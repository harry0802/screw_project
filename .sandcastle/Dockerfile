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

# PHP 8.4（sury）讓 agent 能跑 laravel 的 PHPUnit。composer.lock 有套件要求 >=8.4.1、也有套件上限 8.4，所以寫死 8.4。
# 不裝 php8.4 metapackage，它會順便裝 apache。
RUN curl -sSLo /tmp/debsuryorg-archive-keyring.deb https://packages.sury.org/debsuryorg-archive-keyring.deb \
  && dpkg -i /tmp/debsuryorg-archive-keyring.deb \
  && rm /tmp/debsuryorg-archive-keyring.deb \
  && echo "deb [signed-by=/usr/share/keyrings/debsuryorg-archive-keyring.gpg] https://packages.sury.org/php/ bookworm main" \
    > /etc/apt/sources.list.d/php.list \
  && apt-get update \
  && apt-get install -y --no-install-recommends \
    php8.4-cli php8.4-common php8.4-dev php-pear \
    php8.4-mbstring php8.4-xml php8.4-curl php8.4-sqlite3 \
    php8.4-bcmath php8.4-intl php8.4-zip \
    libaio1 unzip \
  && rm -rf /var/lib/apt/lists/*

# Oracle Instant Client 19.32（正式機的 19.10 已沒有 ZIP 可下載，大版本相同）
ARG IC_DIR=/opt/oracle/instantclient_19_32
ARG IC_BASE=https://download.oracle.com/otn_software/linux/instantclient/1932000
RUN mkdir -p /opt/oracle && cd /opt/oracle \
  && curl -fsSLO ${IC_BASE}/instantclient-basic-linux.x64-19.32.0.0.0dbru.zip \
  && curl -fsSLO ${IC_BASE}/instantclient-sdk-linux.x64-19.32.0.0.0dbru.zip \
  && echo "1749ca1eb5f75b038f2b7ce0abc42eb4575928159259fc4fc851c54a8ca7b002  instantclient-basic-linux.x64-19.32.0.0.0dbru.zip" | sha256sum -c - \
  && echo "1698b3be6dde8b7e90501a62122cb9c160c712eb709deb7129d915a504b76158  instantclient-sdk-linux.x64-19.32.0.0.0dbru.zip" | sha256sum -c - \
  && unzip -oq instantclient-basic-linux.x64-19.32.0.0.0dbru.zip \
  && unzip -oq instantclient-sdk-linux.x64-19.32.0.0.0dbru.zip \
  && rm -f ./*.zip \
  && echo ${IC_DIR} > /etc/ld.so.conf.d/oracle-instantclient.conf \
  && ldconfig

# oci8 對齊 laravel/Dockerfile 的 3.4.0
RUN printf 'instantclient,%s\n' "${IC_DIR}" | pecl install oci8-3.4.0 \
  && echo 'extension=oci8.so' > /etc/php/8.4/mods-available/oci8.ini \
  && phpenmod -v 8.4 oci8 \
  && php -m | grep -q '^oci8$'

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

# Build-args for UID/GID alignment: sandcastle docker build-image
# defaults these to the host user's UID/GID so image-built files
# and bind-mounted files share an owner without runtime chown.
ARG AGENT_UID=1000
ARG AGENT_GID=1000

# Rename the base image's "node" user to "agent" and align UID/GID.
RUN groupmod -o -g $AGENT_GID node && usermod -o -u $AGENT_UID -g $AGENT_GID -d /home/agent -m -l agent node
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
