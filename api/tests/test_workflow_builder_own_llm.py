"""The agent builder on the organization's own LLM, over a stubbed HTTP transport."""

import json
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from fastapi import HTTPException
from langchain_core.messages import (
    HumanMessage,
    SystemMessage,
    ToolMessage,
)

from api.services.configuration import registry
from api.services.configuration.model_destinations import _http
from api.services.workflow.builder_runtime import model as adapter
from api.services.workflow.builder_runtime import own_llm
from api.services.workflow.builder_runtime.errors import BuilderModelError

TOOL = {
    "type": "function",
    "function": {
        "name": "save",
        "description": "Save it",
        "parameters": {"type": "object", "properties": {"x": {"type": "integer"}}},
    },
}


def _use(monkeypatch, llm):
    monkeypatch.setattr(
        own_llm.ai_model_configuration,
        "get_resolved_ai_model_configuration",
        AsyncMock(return_value=SimpleNamespace(effective=SimpleNamespace(llm=llm))),
    )


def _serve(monkeypatch, *replies):
    """Answer the provider's HTTP requests in order and record them."""
    requests, queue = [], list(replies)

    def handle(request):
        requests.append(
            SimpleNamespace(
                url=str(request.url),
                headers=request.headers,
                body=json.loads(request.content),
            )
        )
        status, body = queue.pop(0)
        return _http.Response(status, json=body)

    monkeypatch.setattr(
        own_llm,
        "model_http_options",
        lambda url: {
            "http_client": _http.AsyncClient(transport=_http.MockTransport(handle)),
            "max_retries": 0,
        },
    )
    return requests


def _chat(message, finish_reason="stop"):
    return 200, {
        "id": "c",
        "object": "chat.completion",
        "created": 1,
        "model": "m",
        "choices": [{"index": 0, "finish_reason": finish_reason, "message": message}],
        "usage": {"prompt_tokens": 5, "completion_tokens": 2, "total_tokens": 7},
    }


def _model():
    return adapter.BuilderChatModel(organization_id=7, user_id="3").bind(tools=[TOOL])


def test_which_configurations_the_builder_can_use():
    usable = own_llm.own_llm_from_config
    assert usable(None) is None
    assert usable(registry.DograhLLMService(api_key="k")) is None
    assert usable(registry.GoogleVertexLLMConfiguration(project_id="p")) is None
    assert usable(registry.GroqLLMService(api_key=["", "second"])).api_key == "second"
    assert usable(registry.GroqLLMService(api_key="  ")) is None
    # A local server needs no key.
    assert usable(registry.SpeachesLLMConfiguration()).base_url.startswith(
        "http://localhost"
    )
    assert "secret" not in repr(usable(registry.GroqLLMService(api_key="secret")))


async def test_the_organizations_llm_comes_before_a_dograh_key(monkeypatch):
    find_key = AsyncMock(return_value="dograh-key")
    monkeypatch.setattr(
        adapter.mps_service_key_client, "find_runtime_service_key", find_key
    )
    _use(monkeypatch, registry.GroqLLMService(api_key="k"))
    assert (await adapter.builder_backend(7)).provider == "groq"
    find_key.assert_not_awaited()
    _use(monkeypatch, None)
    assert await adapter.builder_backend(7) == "dograh-key"
    find_key.return_value = None
    with pytest.raises(HTTPException) as error:
        await adapter.builder_backend(7)
    assert error.value.status_code == 400
    assert "Models page" in error.value.detail


async def test_chat_completions_round_trip_with_tools(monkeypatch):
    _use(monkeypatch, registry.GoogleLLMService(api_key="k", model="gemini-3.5-flash"))
    call = {
        "id": "call_1",
        "type": "function",
        "function": {"name": "save", "arguments": '{"x": 1}'},
        "extra_content": {"google": {"thought_signature": "sig"}},
    }
    requests = _serve(
        monkeypatch,
        _chat({"role": "assistant", "content": None, "tool_calls": [call]}),
        _chat({"role": "assistant", "content": "Saved"}),
        _chat({"role": "assistant", "content": "Still here"}),
    )
    history = [SystemMessage("Rules"), HumanMessage("Save 1")]
    first = await _model().ainvoke(history)
    assert first.tool_calls[0]["args"] == {"x": 1}
    history += [first, ToolMessage("ok", tool_call_id="call_1")]
    assert (await _model().ainvoke(history)).content == "Saved"
    sent = requests[1]
    assert sent.url.startswith(
        "https://generativelanguage.googleapis.com/v1beta/openai"
    )
    assert sent.headers["authorization"] == "Bearer k"
    # Gemini needs its thought signature back with the call.
    assert sent.body["messages"][2]["tool_calls"][0] == call
    assert sent.body["messages"][3]["tool_call_id"] == "call_1"
    # No Dograh-only fields reach the provider.
    assert not {"metadata", "cache_control"} & set(sent.body)
    assert "cache_control" not in json.dumps(sent.body)
    # Another provider would reject that field, so it is dropped on a switch.
    _use(monkeypatch, registry.GroqLLMService(api_key="k"))
    await _model().ainvoke(history)
    assert "extra_content" not in json.dumps(requests[2].body)


async def test_openai_runs_on_responses_and_replays_its_own_items(monkeypatch):
    _use(monkeypatch, registry.OpenAILLMService(api_key="k", model="gpt-5.2"))
    output = [
        {"type": "reasoning", "id": "rs_1", "summary": [], "encrypted_content": "enc"},
        {
            "type": "function_call",
            "id": "fc_1",
            "status": "completed",
            "call_id": "call_1",
            "name": "save",
            "arguments": '{"x": 2}',
        },
    ]
    base = {
        "id": "r",
        "object": "response",
        "created_at": 1,
        "model": "gpt-5.2",
        "status": "completed",
        "parallel_tool_calls": True,
        "tool_choice": "auto",
        "tools": [],
    }
    message = {
        "type": "message",
        "id": "msg_1",
        "role": "assistant",
        "status": "completed",
        "content": [{"type": "output_text", "text": "Done", "annotations": []}],
    }
    requests = _serve(
        monkeypatch,
        (200, {**base, "output": output}),
        (200, {**base, "output": [message]}),
        _chat({"role": "assistant", "content": "ok"}),
    )
    history = [SystemMessage("Rules"), HumanMessage("Save 2")]
    first = await _model().ainvoke(history)
    assert first.tool_calls[0]["id"] == "call_1"
    history += [first, ToolMessage("ok", tool_call_id="call_1")]
    assert (await _model().ainvoke(history)).content == "Done"
    assert requests[0].url == "https://api.openai.com/v1/responses"
    assert requests[0].body["store"] is False
    assert requests[0].body["tools"][0]["name"] == "save"
    kinds = [item.get("type") or item["role"] for item in requests[1].body["input"]]
    assert kinds == [
        "system",
        "user",
        "reasoning",
        "function_call",
        "function_call_output",
    ]
    assert requests[1].body["input"][2]["encrypted_content"] == "enc"
    # After a switch, the next provider gets the plain conversation only.
    _use(monkeypatch, registry.GroqLLMService(api_key="k"))
    await _model().ainvoke(history)
    assert set(requests[2].body["messages"][2]) <= {"role", "content", "tool_calls"}


async def test_a_conversation_started_elsewhere_continues_on_openai(monkeypatch):
    _use(monkeypatch, registry.OpenAILLMService(api_key="k", model="gpt-5.2"))
    llm = await own_llm.find_own_llm(7)
    call = {
        "id": "c1",
        "type": "function",
        "function": {"name": "f", "arguments": "{}"},
    }
    assert own_llm._response_input(
        llm,
        [
            {"role": "assistant", "content": "Hi", "tool_calls": [call]},
            {"role": "tool", "tool_call_id": "c1", "content": "ok"},
        ],
    ) == [
        {"role": "assistant", "content": "Hi"},
        {"type": "function_call", "call_id": "c1", "name": "f", "arguments": "{}"},
        {"type": "function_call_output", "call_id": "c1", "output": "ok"},
    ]


async def test_a_cut_off_answer_asks_for_a_repair(monkeypatch):
    _use(monkeypatch, registry.SarvamLLMConfiguration(api_key="k"))
    requests = _serve(
        monkeypatch, _chat({"role": "assistant", "content": "Par"}, "length")
    )
    result = await _model().ainvoke([HumanMessage("Hi")])
    assert "output limit" in result.additional_kwargs["builder_repair"]
    # Sarvam's own default would cut every workflow short.
    assert requests[0].body["max_tokens"] == 8192


@pytest.mark.parametrize(
    "upstream,status,text",
    [
        (401, 401, "was refused"),
        (404, 404, "Choose another"),
        (429, 429, "limit"),
        (500, 503, "Could not reach"),
    ],
)
async def test_provider_failures_are_safe_to_show(monkeypatch, upstream, status, text):
    _use(monkeypatch, registry.GroqLLMService(api_key="sk-secret"))
    _serve(monkeypatch, (upstream, {"error": {"message": "echo sk-secret prompt"}}))
    with pytest.raises(BuilderModelError) as error:
        await _model().ainvoke([HumanMessage("Hi")])
    assert error.value.status_code == status
    assert text in error.value.detail
    assert "Dograh" not in error.value.detail
    assert "sk-secret" not in json.dumps(error.value.event())
