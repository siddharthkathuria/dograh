"""Run the agent builder on the LLM the organization connected itself.

The builder speaks the OpenAI chat-completion shape. OpenAI's own endpoint is
called through the Responses API, the one surface where every current model
accepts tools; every other provider is called through its OpenAI-compatible
Chat Completions endpoint. Both return the same chat-completion shaped dict.
"""

import random
from dataclasses import dataclass, field
from typing import Any
from urllib.parse import urlsplit

import openai
from fastapi import HTTPException

from api.errors.failure import ErrorSource, classify_exception, extract_http_status
from api.services.configuration import ai_model_configuration
from api.services.configuration.model_destinations import (
    model_http_options,
    validate_provider_origin,
)
from api.services.configuration.options.openai import (
    OPENAI_HOST,
    openai_uses_responses,
)
from api.services.configuration.registry import HOPPER_API_BASE_URL, ServiceProviders
from api.utils.url_security import validate_user_configured_service_url

from .errors import BuilderModelError

# Under the 300s builder step deadline (service.py), so that stays the outer bound.
_TIMEOUT = openai.Timeout(290, connect=10)
_GOOGLE_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai/"
_FIXED_BASE_URLS = {
    ServiceProviders.GOOGLE.value: _GOOGLE_BASE_URL,
    ServiceProviders.GROQ.value: "https://api.groq.com/openai/v1",
    ServiceProviders.HOPPER.value: HOPPER_API_BASE_URL,
}
# Providers whose connection carries an OpenAI-compatible base_url.
_BASE_URL_PROVIDERS = {
    ServiceProviders.OPENAI.value,
    ServiceProviders.ATLASCLOUD.value,
    ServiceProviders.OPENROUTER.value,
    ServiceProviders.SPEACHES.value,
    ServiceProviders.HUGGINGFACE.value,
    ServiceProviders.MINIMAX.value,
    ServiceProviders.SARVAM.value,
}
# What a chat-completion request may carry per message. Anything else a
# provider returned (reasoning text, annotations) belongs to that provider.
_WIRE_KEYS = {"role", "content", "tool_calls", "tool_call_id", "name"}
_RESPONSE_ITEMS = "responses_items"
_ITEMS_SCOPE = "responses_scope"
# Output budgets are left to the provider unless its default is too small to
# hold a workflow. Sarvam stops at 2,048 tokens when none is given.
_MAX_TOKENS = {ServiceProviders.SARVAM.value: 8192}


@dataclass(frozen=True)
class OwnLLM:
    provider: str
    model: str
    base_url: str
    # Kept out of repr so a logged exception or trace never shows it.
    api_key: str = field(repr=False)
    headers: dict[str, str] = field(default_factory=dict)
    extra_body: dict[str, Any] = field(default_factory=dict)

    @property
    def uses_responses(self) -> bool:
        return self.provider == ServiceProviders.OPENAI.value and (
            urlsplit(self.base_url).hostname == OPENAI_HOST
            or openai_uses_responses(self.model, self.base_url)
        )

    @property
    def scope(self) -> str:
        """Opaque reasoning items only make sense to the model that wrote them."""
        return f"{self.provider}:{self.model}"


def _pick_key(llm: Any) -> str:
    """One of the configured keys, as calls do, never a blank entry."""
    # Reading llm.api_key picks at random from a list, blanks included.
    keys = [key.strip() for key in llm.get_all_api_keys() if key and key.strip()]
    return random.choice(keys) if keys else ""


def own_llm_from_config(llm: Any) -> OwnLLM | None:
    """The builder's connection for a configured LLM, or None if it can't use it."""
    if llm is None:
        return None
    provider = str(getattr(llm.provider, "value", llm.provider))
    if provider in _BASE_URL_PROVIDERS:
        base_url = llm.base_url
    elif provider in _FIXED_BASE_URLS:
        base_url = _FIXED_BASE_URLS[provider]
    else:
        # Dograh runs through MPS; Vertex, Azure and Bedrock sign requests in
        # ways this client does not implement.
        return None
    api_key = _pick_key(llm)
    if not api_key:
        # Local OpenAI-compatible servers usually need no key.
        if provider != ServiceProviders.SPEACHES.value:
            return None
        api_key = "none"
    headers, extra_body = {}, {}
    if provider == ServiceProviders.HUGGINGFACE.value and llm.bill_to:
        headers["X-HF-Bill-To"] = llm.bill_to
    if provider == ServiceProviders.OPENROUTER.value and llm.provider_order:
        extra_body["provider"] = {"order": llm.provider_order}
    return OwnLLM(
        provider=provider,
        model=llm.model,
        base_url=base_url,
        api_key=api_key,
        headers=headers,
        extra_body=extra_body,
    )


async def find_own_llm(organization_id: int) -> OwnLLM | None:
    """The LLM of the organization's default model configuration, if usable."""
    resolved = await ai_model_configuration.get_resolved_ai_model_configuration(
        organization_id=organization_id
    )
    return own_llm_from_config(resolved.effective.llm)


def _client(llm: OwnLLM) -> openai.AsyncOpenAI:
    try:
        validate_user_configured_service_url(llm.base_url, field_name="base_url")
        validate_provider_origin(llm.base_url, llm.provider, role="llm")
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from exc
    options = {"max_retries": 2, **model_http_options(llm.base_url)}
    return openai.AsyncOpenAI(
        api_key=llm.api_key,
        base_url=llm.base_url,
        default_headers=llm.headers or None,
        timeout=_TIMEOUT,
        **options,
    )


def _text(content: Any) -> str:
    if isinstance(content, list):
        return "".join(part.get("text", "") for part in content)
    return content or ""


def _chat_messages(llm: OwnLLM, messages: list[dict]) -> list[dict]:
    wire = []
    for message in messages:
        kept = {k: v for k, v in message.items() if k in _WIRE_KEYS}
        if kept.get("tool_calls") and llm.provider != ServiceProviders.GOOGLE.value:
            # Gemini returns its thought signature inside the tool call and
            # wants it back; other providers reject the unknown field.
            kept["tool_calls"] = [
                {k: v for k, v in call.items() if k in ("id", "type", "function")}
                for call in kept["tool_calls"]
            ]
        wire.append(kept)
    return wire


def _response_input(llm: OwnLLM, messages: list[dict]) -> list[dict]:
    items: list[dict] = []
    for message in messages:
        role = message["role"]
        if role == "tool":
            items.append(
                {
                    "type": "function_call_output",
                    "call_id": message["tool_call_id"],
                    "output": _text(message.get("content")),
                }
            )
            continue
        if role == "assistant":
            if message.get(_ITEMS_SCOPE) == llm.scope:
                # Reasoning, text and calls exactly as the model wrote them.
                items.extend(message[_RESPONSE_ITEMS])
                continue
            if text := _text(message.get("content")):
                items.append({"role": "assistant", "content": text})
            items.extend(
                {
                    "type": "function_call",
                    "call_id": call["id"],
                    "name": call["function"]["name"],
                    "arguments": call["function"]["arguments"],
                }
                for call in message.get("tool_calls") or []
            )
            continue
        items.append({"role": role, "content": _text(message.get("content"))})
    return items


def _response_tool_choice(choice: str | dict | None) -> str | dict | None:
    if isinstance(choice, dict) and "function" in choice:
        return {"type": "function", "name": choice["function"]["name"]}
    return choice


def _response_as_chat(llm: OwnLLM, response: dict) -> dict:
    """Shape a Responses result like a chat completion, as MPS returns it."""
    if response.get("status") == "failed":
        raise openai.APIError(
            "The model could not complete the response",
            request=None,  # type: ignore[arg-type]
            body=response.get("error"),
        )
    text, calls, items = [], [], []
    for item in response.get("output") or []:
        # Nothing is stored at OpenAI, so an item's id refers to nothing there.
        items.append({k: v for k, v in item.items() if k not in ("id", "status")})
        if item["type"] == "message":
            text.extend(
                part.get("text") or part.get("refusal") or ""
                for part in item.get("content") or []
            )
        elif item["type"] == "function_call":
            calls.append(
                {
                    "id": item["call_id"],
                    "type": "function",
                    "function": {"name": item["name"], "arguments": item["arguments"]},
                }
            )
    message = {
        "role": "assistant",
        "content": "".join(text),
        _RESPONSE_ITEMS: items,
        _ITEMS_SCOPE: llm.scope,
    }
    if calls:
        message["tool_calls"] = calls
    usage = response.get("usage") or {}
    details = usage.get("input_tokens_details") or {}
    return {
        "model": response.get("model", llm.model),
        "choices": [
            {
                "message": message,
                "finish_reason": "length"
                if response.get("status") == "incomplete"
                else "stop",
            }
        ],
        "usage": {
            "prompt_tokens": usage.get("input_tokens", 0),
            "completion_tokens": usage.get("output_tokens", 0),
            "total_tokens": usage.get("total_tokens", 0),
            "prompt_tokens_details": {"cached_tokens": details.get("cached_tokens", 0)},
        },
    }


def _given(**values) -> dict:
    return {key: value for key, value in values.items() if value}


async def create_own_completion(
    llm: OwnLLM,
    *,
    messages: list[dict],
    tools: list[dict] | None = None,
    tool_choice: str | dict | None = None,
) -> dict:
    async with _client(llm) as client:
        if llm.uses_responses:
            response = await client.responses.create(
                model=llm.model,
                input=_response_input(llm, messages),
                store=False,
                include=["reasoning.encrypted_content"],
                **_given(
                    tools=[
                        {"type": "function", "strict": False, **tool["function"]}
                        for tool in tools or []
                    ],
                    tool_choice=_response_tool_choice(tool_choice),
                ),
            )
            return _response_as_chat(llm, response.model_dump(exclude_none=True))
        completion = await client.chat.completions.create(
            model=llm.model,
            messages=_chat_messages(llm, messages),
            **_given(
                tools=tools,
                tool_choice=tool_choice,
                max_tokens=_MAX_TOKENS.get(llm.provider),
                extra_body=llm.extra_body,
            ),
        )
        return completion.model_dump(exclude_none=True)


def own_llm_error(exc: Exception, llm: OwnLLM) -> BuilderModelError:
    """A safe message for a provider failure. Never the provider's own text."""
    failure = classify_exception(exc, source=ErrorSource.LLM, provider=llm.provider)
    upstream = extract_http_status(exc)
    name = f"your model provider ({llm.provider})"
    if isinstance(exc, openai.APITimeoutError) or upstream in {408, 504}:
        status, message = 504, f"The agent builder timed out waiting for {name}."
    elif upstream in {401, 403}:
        status, message = (
            upstream,
            f"The API key for {name} was refused. Check it on the Models page, then try again.",
        )
    elif upstream == 402:
        status, message = 402, f"Your account at {name} is out of credit."
    elif upstream == 429:
        status, message = (
            429,
            f"Rate or usage limit reached at {name}. Wait a moment or check the account's balance.",
        )
    elif upstream is not None and 400 <= upstream < 500:
        status, message = (
            upstream,
            (
                f"The model {llm.model} at {name} rejected the request "
                f"(HTTP {upstream}). The agent builder needs a chat model that "
                "supports tools. Choose another on the Models page."
            ),
        )
    else:
        status, message = 503, f"Could not reach {name}. Please try again later."
    return BuilderModelError(
        failure, upstream_status_code=upstream, status_code=status, message=message
    )
