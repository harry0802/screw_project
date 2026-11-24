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
    php8.4-bcmath php8.4-intl php8.4-zip php8.4-ldap \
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
#! PECL 的 REST 下載點已下線，pecl install 會回 "No releases available"；改抓 GitHub 原始碼編譯
#* GitHub tag v3.4 即 3.4.0（php_oci8.h 的 PHP_OCI8_VERSION）
ARG OCI8_SHA256=1ca31ff9227b4f1ea75b4598d1e6e415e0364302449c7c5b2fa1fd1cfbdb3ec1
RUN curl -fsSL https://github.com/php/pecl-database-oci8/archive/refs/tags/v3.4.tar.gz -o /tmp/oci8.tar.gz \
  && echo "${OCI8_SHA256}  /tmp/oci8.tar.gz" | sha256sum -c - \
  && mkdir /tmp/oci8 && tar -xzf /tmp/oci8.tar.gz -C /tmp/oci8 --strip-components=1 \
  && cd /tmp/oci8 \
  && phpize8.4 \
  && ./configure --with-php-config=php-config8.4 --with-oci8=instantclient,${IC_DIR} \
  && make -j"$(nproc)" && make install \
  && cd / && rm -rf /tmp/oci8 /tmp/oci8.tar.gz \
  && echo 'extension=oci8.so' > /etc/php/8.4/mods-available/oci8.ini \
  && phpenmod -v 8.4 oci8 \
  && php -m | grep -q '^oci8$'

# 跟 laravel/Dockerfile 同一支；問題回報的 LINE 測試用它現做影片素材
# ffmpeg 靜態執行檔（含 ffprobe）：問題回報推 LINE 時截影片第一格當預覽圖（之後壓縮影片也用它）。
# 用靜態版不靠發行版套件庫，docker、正式主機、sandcastle 都裝同一支；路徑對應 laravel/config/field_issue.php 的 ffmpeg_path
#! johnvansickle 換新版後舊版會搬到 old-releases/，網址失效時改抓 https://johnvansickle.com/ffmpeg/old-releases/ffmpeg-7.0.2-amd64-static.tar.xz（雜湊不變）
ARG FFMPEG_VERSION=7.0.2
ARG FFMPEG_SHA256=abda8d77ce8309141f83ab8edf0596834087c52467f6badf376a6a2a4c87cf67
RUN curl -fsSL https://johnvansickle.com/ffmpeg/releases/ffmpeg-${FFMPEG_VERSION}-amd64-static.tar.xz -o /tmp/ffmpeg.tar.xz \
  && echo "${FFMPEG_SHA256}  /tmp/ffmpeg.tar.xz" | sha256sum -c - \
  && mkdir /tmp/ffmpeg && tar -xJf /tmp/ffmpeg.tar.xz -C /tmp/ffmpeg --strip-components=1 \
  && install -m 755 /tmp/ffmpeg/ffmpeg /tmp/ffmpeg/ffprobe /usr/local/bin/ \
  && rm -rf /tmp/ffmpeg /tmp/ffmpeg.tar.xz \
  && /usr/local/bin/ffmpeg -version >/dev/null && /usr/local/bin/ffprobe -version >/dev/null

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

# Playwright Chromium（含系統套件）讓 agent 能跑 mes 的假資料版 E2E（不需要後端）。
#! 瀏覽器版本綁 Playwright 版本：要跟 mes/package.json 的 @playwright/test 對齊，升版時這裡一起改再重 build
ENV PLAYWRIGHT_BROWSERS_PATH=/opt/ms-playwright
RUN npx -y playwright@1.65.0 install --with-deps chromium \
  && chmod -R a+rX /opt/ms-playwright \
  && rm -rf /var/lib/apt/lists/*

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
