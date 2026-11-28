#!/usr/bin/env node
import { execSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';

const ROOT_DIR = process.cwd();
const COMPOSE_FILE = 'docker-compose.remote.yml';
const REMOTE_HOST_IP = process.env.REMOTE_HOST_IP || '192.168.1.100';
const REMOTE_DOCKER_CONTEXT = process.env.REMOTE_DOCKER_CONTEXT || 'lemon-remote';
const REMOTE_DOCKER_HOST = process.env.REMOTE_DOCKER_HOST || '';
const STAGE_DIR = path.join(ROOT_DIR, '.docker-stage', '@lemon');
const LEMON_ACTIONS_PACKAGES = path.resolve(ROOT_DIR, '../lemon-actions/packages');
const LINKED_PACKAGES = [
  { name: 'core-combinator', dir: 'core-combinator' },
  { name: 'core-combinator-sdk', dir: 'core-combinator-sdk' },
];

const FRONTEND_SERVICES = ['feed-app', 'calendar-app', 'admin-cms', 'feed-watchers'];
const ALL_SERVICES = ['postgres', 'backend', ...FRONTEND_SERVICES, 'gateway'];

const SERVICE_FILTERS = {
  'feed-app': '@lenta/feed-app',
  'calendar-app': '@lenta/calendar-app',
  'admin-cms': 'lemon-seasons-admin',
  'feed-watchers': '@lenta/feed-watchers',
};

function getRemoteDockerEnv(extra = {}) {
  const env = { ...process.env, ...extra };
  // Prevent corporate/local HTTP_PROXY from intercepting LAN TCP Docker API traffic
  delete env.HTTP_PROXY;
  delete env.HTTPS_PROXY;
  delete env.http_proxy;
  delete env.https_proxy;
  env.NO_PROXY = `${REMOTE_HOST_IP},localhost,127.0.0.1,100.72.50.18`;
  if (REMOTE_DOCKER_HOST) {
    env.DOCKER_HOST = REMOTE_DOCKER_HOST;
  } else {
    delete env.DOCKER_HOST;
  }
  return env;
}

function stageLinkedPackages() {
  fs.rmSync(path.join(ROOT_DIR, '.docker-stage'), { recursive: true, force: true });
  fs.mkdirSync(STAGE_DIR, { recursive: true });

  for (const pkg of LINKED_PACKAGES) {
    const srcDir = path.join(LEMON_ACTIONS_PACKAGES, pkg.dir);
    const dstDir = path.join(STAGE_DIR, pkg.name);
    if (!fs.existsSync(path.join(srcDir, 'dist'))) {
      throw new Error(`Missing dist/ for ${pkg.name} in ${srcDir}. Run build in lemon-actions first.`);
    }
    fs.mkdirSync(dstDir, { recursive: true });
    fs.copyFileSync(path.join(srcDir, 'package.json'), path.join(dstDir, 'package.json'));
    fs.cpSync(path.join(srcDir, 'dist'), path.join(dstDir, 'dist'), { recursive: true });

    // Also mirror into workspace node_modules/@lemon so local NestJS runtime resolves identically
    for (const nmBase of [
      path.join(ROOT_DIR, 'node_modules', '@lemon', pkg.name),
      path.join(ROOT_DIR, 'apps', 'backend', 'node_modules', '@lemon', pkg.name),
    ]) {
      fs.rmSync(nmBase, { recursive: true, force: true });
      fs.mkdirSync(nmBase, { recursive: true });
      fs.copyFileSync(path.join(srcDir, 'package.json'), path.join(nmBase, 'package.json'));
      fs.cpSync(path.join(srcDir, 'dist'), path.join(nmBase, 'dist'), { recursive: true });
    }
  }
}

function cleanupStage() {
  fs.rmSync(path.join(ROOT_DIR, '.docker-stage'), { recursive: true, force: true });
}

function runLocal(cmd, extraEnv = {}) {
  return execSync(cmd, {
    cwd: ROOT_DIR,
    stdio: 'inherit',
    encoding: 'utf-8',
    env: { ...process.env, ...extraEnv },
  });
}

function runRemoteCompose(args, options = {}) {
  const prefix = REMOTE_DOCKER_HOST ? 'docker' : `docker --context ${REMOTE_DOCKER_CONTEXT}`;
  const cmd = `${prefix} compose -f ${COMPOSE_FILE} ${args}`;
  return execSync(cmd, {
    cwd: ROOT_DIR,
    stdio: options.silent ? 'pipe' : 'inherit',
    encoding: 'utf-8',
    env: getRemoteDockerEnv(),
  });
}

function resolveRequestedServices(rawArgs) {
  const tokens = rawArgs.filter((arg) => !arg.startsWith('--'));
  if (tokens.length === 0) return [];
  const expanded = [];
  for (const token of tokens) {
    if (token === 'web' || token === 'frontends') {
      expanded.push(...FRONTEND_SERVICES);
    } else if (ALL_SERVICES.includes(token)) {
      expanded.push(token);
    } else {
      throw new Error(`Неизвестный сервис "${token}". Доступные: ${ALL_SERVICES.join(', ')}, web`);
    }
  }
  return [...new Set(expanded)];
}

function buildFrontendBundles(targets) {
  const webTargets = targets.length === 0 ? FRONTEND_SERVICES : targets.filter((s) => s in SERVICE_FILTERS);
  if (webTargets.length === 0) return;

  const filterFlags = webTargets.map((s) => `--filter=${SERVICE_FILTERS[s]}`).join(' ');
  console.log(`🏗️ Сборка production-бандлов (${webTargets.join(', ')})...`);
  runLocal(`npx turbo run build ${filterFlags}`, {
    VITE_API_URL: '',
    VITE_ADMIN_API_URL: '',
  });
}

function printStatus() {
  const dockerTarget = REMOTE_DOCKER_HOST || `context:${REMOTE_DOCKER_CONTEXT} (${REMOTE_HOST_IP})`;
  console.log(`\n====================================================================`);
  console.log(`🍋 LEMON SEASONS — УДАЛЁННЫЙ СТЕНД (${dockerTarget})`);
  console.log(`====================================================================\n`);
  runRemoteCompose('ps -a');
  console.log(`\nТочки доступа:`);
  console.log(`  Feed App:     http://${REMOTE_HOST_IP}:5175`);
  console.log(`  Feed Watchers:http://${REMOTE_HOST_IP}:5178`);
  console.log(`  Calendar App: http://${REMOTE_HOST_IP}:5174`);
  console.log(`  Admin CMS:    http://${REMOTE_HOST_IP}:5173`);
  console.log(`  Gateway:      http://${REMOTE_HOST_IP}:8090`);
  console.log(`  Backend API:  http://${REMOTE_HOST_IP}:3001/api/health`);
  console.log(`  PostgreSQL:   ${REMOTE_HOST_IP}:${process.env.REMOTE_POSTGRES_PORT || 5435}\n`);
}

const COMMAND_HANDLERS = {
  status: () => {
    printStatus();
  },

  'sync:sdk': () => {
    stageLinkedPackages();
    cleanupStage();
    console.log('✅ Synced @lemon/core-combinator and @lemon/core-combinator-sdk into node_modules/@lemon');
  },

  'db:up': () => {
    console.log(`🐘 Запуск удалённой БД PostgreSQL на ${REMOTE_HOST_IP}...`);
    runRemoteCompose('up -d postgres');
    printStatus();
  },

  'backend:stop': () => {
    console.log(`🛑 Остановка удалённого backend (БД на ${REMOTE_HOST_IP} остаётся работать для dev)...`);
    runRemoteCompose('stop backend');
    printStatus();
  },

  'backend:start': (args) => {
    const withBuild = args.includes('--build');
    const flags = withBuild ? '--build ' : '';
    console.log(`🚀 Запуск удалённого backend на ${REMOTE_HOST_IP}...`);
    if (withBuild) {
      stageLinkedPackages();
    }
    try {
      runRemoteCompose(`up -d ${flags}backend`);
    } finally {
      cleanupStage();
    }
    printStatus();
  },

  deploy: (args) => {
    const targets = resolveRequestedServices(args);
    buildFrontendBundles(targets);
    const serviceList = targets.join(' ');
    const dockerTarget = REMOTE_DOCKER_HOST || `context:${REMOTE_DOCKER_CONTEXT} (${REMOTE_HOST_IP})`;
    const needsSdkStage = targets.length === 0 || targets.includes('backend');
    if (needsSdkStage) {
      stageLinkedPackages();
    }
    try {
      console.log(`🐳 Деплой на ${dockerTarget}: ${serviceList || 'весь стек'}...`);
      runRemoteCompose(`up -d --build ${serviceList}`.trim());
    } finally {
      cleanupStage();
    }
    printStatus();
  },

  logs: (args) => {
    const targets = resolveRequestedServices(args);
    const serviceList = targets.join(' ');
    runRemoteCompose(`logs -f --tail=100 ${serviceList}`.trim());
  },
};

function main() {
  const [, , rawCommand = 'status', ...restArgs] = process.argv;
  const handler = COMMAND_HANDLERS[rawCommand];
  if (!handler) {
    console.error(
      `❌ Неизвестная команда "${rawCommand}". Доступные: ${Object.keys(COMMAND_HANDLERS).join(', ')}`,
    );
    process.exit(1);
  }
  handler(restArgs);
}

main();
