FROM mambaorg/micromamba:2-debian12-slim

# The newest CPU build conda-forge has for both Intel/AMD and ARM computers.
RUN micromamba install -y -n base -c conda-forge "llama.cpp=13209=cpu*" \
 && micromamba clean -afy

EXPOSE 8881
# One conversation at a time, with Qwen's slow "thinking" switched off.
ENTRYPOINT ["/opt/conda/bin/llama-server", "--host", "0.0.0.0", "--port", "8881", \
  "--ctx-size", "16384", "--parallel", "1", "--jinja", "--reasoning-budget", "0", \
  "--chat-template-kwargs", "{\"enable_thinking\":false}"]
