FROM node:22-bookworm

# Install system dependencies
RUN apt-get update && apt-get install -y \
  git \
  curl \
  jq \
  wget \
  && rm -rf /var/lib/apt/lists/*

# Issue tracker is a GitHub repo, accessed via the `gh` CLI.
RUN mkdir -p -m 755 /etc/apt/keyrings \
  && wget -qO- https://cli.github.com/packages/githubcli-archive-keyring.gpg | tee /etc/apt/keyrings/githubcli-archive-keyring.gpg > /dev/null \
  && chmod go+r /etc/apt/keyrings/githubcli-archive-keyring.gpg \
  && echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/githubcli-archive-keyring.gpg] https://cli.github.com/packages stable main" | tee /etc/apt/sources.list.d/github-cli.list > /dev/null \
  && apt-get update \
  && apt-get install -y gh \
  && rm -rf /var/lib/apt/lists/*

# Docker CLI + compose plugin only (no daemon) — talks to the HOST's docker daemon
# over the socket bind-mounted by .sandcastle/main.mts ("Docker-outside-of-Docker").
# Lets the agent drive `docker compose up docker-webapp-db laravel-app` (see root
# docker-compose.yml / README.md "DB 連線策略") to test context:laravel changes that
# only touch the `webapp` connection, without installing PHP/Composer/oci8 here —
# those already live inside the `laravel-app` image, built from ./laravel/Dockerfile.
RUN install -m 0755 -d /etc/apt/keyrings \
  && curl -fsSL https://download.docker.com/linux/debian/gpg -o /etc/apt/keyrings/docker.asc \
  && chmod a+r /etc/apt/keyrings/docker.asc \
  && echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/debian $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | tee /etc/apt/sources.list.d/docker.list > /dev/null \
  && apt-get update \
  && apt-get install -y docker-ce-cli docker-compose-plugin \
  && rm -rf /var/lib/apt/lists/*

# Build-args for UID/GID alignment: sandcastle docker build-image
# defaults these to the host user's UID/GID so image-built files
# and bind-mounted files share an owner without runtime chown.
ARG AGENT_UID=1000
ARG AGENT_GID=1000

# Rename the base image's "node" user to "agent" and align UID/GID.
RUN groupmod -o -g $AGENT_GID node && usermod -o -u $AGENT_UID -g $AGENT_GID -d /home/agent -m -l agent node

# Docker-outside-of-Docker needs the "agent" user in a group with the SAME GID as
# the host's actual /var/run/docker.sock group owner — `--group-add docker` (set in
# main.mts) only works if that GID exists in *this* image's /etc/group. Verified on
# this host via `stat -c '%g %G' /var/run/docker.sock` → GID 988.
# !! If you run sandcastle on a different host, re-check that GID and pass
# --build-arg DOCKER_SOCK_GID=<value> to `sandcastle docker build-image` (or bake a
# new default here) — a mismatch fails silently at container-create time with
# "unable to find group docker" (GID not registered) or a socket permission denial
# (GID registered but wrong).
ARG DOCKER_SOCK_GID=988
RUN groupadd -g $DOCKER_SOCK_GID docker && usermod -aG docker agent

USER ${AGENT_UID}:${AGENT_GID}

# Install Claude Code CLI
RUN curl -fsSL https://claude.ai/install.sh | bash

# Add Claude to PATH
ENV PATH="/home/agent/.local/bin:$PATH"

WORKDIR /home/agent

# In worktree sandbox mode, Sandcastle bind-mounts the git worktree at /home/agent/workspace
# and overrides the working directory to /home/agent/workspace at container start.
# Structure your Dockerfile so that /home/agent/workspace can serve as the project root.
ENTRYPOINT ["sleep", "infinity"]
