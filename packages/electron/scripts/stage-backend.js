// scripts/stage-backend.js
// Staging script for electron-builder packaging
// Copies backend dist, frontend dist, prisma, and required node_modules

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const ELECTRON_DIR = path.resolve(__dirname, '..');
const STAGED_DIR = path.join(ELECTRON_DIR, 'staged');
const BACKEND_DIR = path.join(ROOT, 'packages', 'backend');
const FRONTEND_DIR = path.join(ROOT, 'packages', 'frontend');
const FRONTEND_STAGED_DIR = path.join(ELECTRON_DIR, 'resources', 'frontend-dist');

const ROOT_NM = path.join(ROOT, 'node_modules');
const BACKEND_NM = path.join(BACKEND_DIR, 'node_modules');

const DB_NAME = 'pharmacy_prod';
const DB_PORT = 15555;

function copyRecursive(src, dest) {
  if (!fs.existsSync(src)) {
    console.warn(`  ⚠️  Source not found: ${src}`);
    return;
  }
  fs.cpSync(src, dest, {
    recursive: true,
    dereference: true,
    filter: (source) => !/query_engine-[^\\/]+\.dll\.node\.tmp\d+$/.test(source),
  });
}

function copyFrontendAssets() {
  console.log('📁 Staging Frontend UI...');
  const frontendDist = path.join(FRONTEND_DIR, 'dist');
  if (!fs.existsSync(frontendDist)) {
    console.log('   ⚠️  Frontend build directory not found. Building frontend...');
    try {
      execSync('yarn build', { cwd: FRONTEND_DIR, stdio: 'inherit' });
    } catch (e) {
      console.error('   ❌ Failed to build frontend UI.');
      return;
    }
  }
  if (fs.existsSync(FRONTEND_STAGED_DIR)) {
    fs.rmSync(FRONTEND_STAGED_DIR, { recursive: true, force: true });
  }
  copyRecursive(frontendDist, FRONTEND_STAGED_DIR);
  console.log('   ✅ Frontend UI successfully staged to: resources/frontend-dist');
}

function copyAllNodeModules(backendStaged) {
  console.log('📁 Copying production node_modules dependencies...');
  const nmStaged = path.join(backendStaged, 'node_modules');
  const pending = Object.keys(require(path.join(BACKEND_DIR, 'package.json')).dependencies || {})
    .map((name) => ({ name, fromDir: BACKEND_DIR, optional: false }));
  const copied = new Set();

  while (pending.length > 0) {
    const { name, fromDir, optional } = pending.pop();
    let current = fromDir;
    let packageDir;

    while (true) {
      const candidate = path.join(current, 'node_modules', ...name.split('/'));
      if (fs.existsSync(path.join(candidate, 'package.json'))) {
        packageDir = candidate;
        break;
      }

      const parent = path.dirname(current);
      if (parent === current) break;
      current = parent;
    }

    if (!packageDir) {
      if (optional) continue;
      throw new Error(`Could not resolve production dependency "${name}" from ${fromDir}`);
    }

    const relativePath = path.relative(ROOT_NM, packageDir);
    if (relativePath.startsWith('..') || path.isAbsolute(relativePath)) {
      throw new Error(`Dependency "${name}" resolved outside root node_modules: ${packageDir}`);
    }

    const destination = path.join(nmStaged, relativePath);
    if (copied.has(destination)) continue;
    copied.add(destination);

    copyRecursive(packageDir, destination);
    const manifest = require(path.join(packageDir, 'package.json'));
    for (const dependency of Object.keys(manifest.dependencies || {})) {
      pending.push({ name: dependency, fromDir: packageDir, optional: false });
    }
    for (const dependency of Object.keys(manifest.optionalDependencies || {})) {
      pending.push({ name: dependency, fromDir: packageDir, optional: true });
    }
    for (const dependency of Object.keys(manifest.peerDependencies || {})) {
      pending.push({ name: dependency, fromDir: packageDir, optional: true });
    }
  }

  const prismaGenSources = [
    path.join(BACKEND_NM, '.prisma'),
    path.join(ROOT_NM, '.prisma'),
  ];
  for (const src of prismaGenSources) {
    if (fs.existsSync(src)) {
      copyRecursive(src, path.join(nmStaged, '.prisma'));
      console.log('   ✅ Prisma generated client copied');
      break;
    }
  }

  console.log(`   ✅ ${copied.size} production packages copied`);
}

function verifyPrismaInstallation(backendStaged) {
  console.log('📁 Verifying Prisma and Database driver installation...');
  const nmStaged = path.join(backendStaged, 'node_modules');
  const checks = [
    { path: path.join(nmStaged, 'prisma'), name: 'prisma package' },
    { path: path.join(nmStaged, '@prisma', 'client'), name: '@prisma/client' },
    { path: path.join(nmStaged, '@prisma', 'engines'), name: '@prisma/engines' },
    { path: path.join(nmStaged, 'pg'), name: 'pg driver' },
    { path: path.join(nmStaged, 'express'), name: 'express' },
    { path: path.join(nmStaged, 'depd'), name: 'depd (transitive)' },
    { path: path.join(nmStaged, 'body-parser'), name: 'body-parser' },
    { path: path.join(nmStaged, 'cors'), name: 'cors' },
  ];
  let allFound = true;
  for (const check of checks) {
    if (fs.existsSync(check.path)) {
      console.log(`   ✅ ${check.name} verified`);
    } else {
      console.warn(`   ⚠️  ${check.name} not found`);
      allFound = false;
    }
  }
  return allFound;
}

console.log('========================================');
console.log('  Staging Backend & Frontend for Electron');
console.log('========================================\n');

if (fs.existsSync(STAGED_DIR)) {
  console.log('🧹 Cleaning staged directory...');
  try {
    fs.rmSync(STAGED_DIR, { recursive: true, force: true });
  } catch (e) {
    console.log('   fs.rmSync failed, trying rmdir...');
    try {
      execSync(`rmdir /s /q "${STAGED_DIR}"`, { stdio: 'ignore' });
    } catch (e2) {
      console.warn('   ⚠️  Could not clean staged directory, continuing anyway...');
    }
  }
}

const backendStaged = path.join(STAGED_DIR, 'backend');
fs.mkdirSync(backendStaged, { recursive: true });

console.log('📁 Copying backend dist...');
const distSrc = path.join(BACKEND_DIR, 'dist');
if (fs.existsSync(distSrc)) {
  copyRecursive(distSrc, path.join(backendStaged, 'dist'));
  console.log('   ✅ dist/ copied');
} else {
  console.warn('   ⚠️  dist/ not found — run yarn build:backend first');
}

console.log('📁 Copying package.json...');
const pkgSrc = path.join(BACKEND_DIR, 'package.json');
if (fs.existsSync(pkgSrc)) {
  fs.copyFileSync(pkgSrc, path.join(backendStaged, 'package.json'));
  console.log('   ✅ package.json copied');
}

console.log('📁 Copying prisma schema and migrations...');
const prismaSrc = path.join(BACKEND_DIR, 'prisma');
if (fs.existsSync(prismaSrc)) {
  copyRecursive(prismaSrc, path.join(backendStaged, 'prisma'));
  console.log('   ✅ prisma/ copied');
}

copyAllNodeModules(backendStaged);
copyFrontendAssets();

const verified = verifyPrismaInstallation(backendStaged);

console.log('📁 Creating Prisma config for production...');
const prismaConfigContent = `// prisma.config.ts - Production config for Pharmacy PMS
import { defineConfig } from 'prisma/config';

export default defineConfig({
  datasource: {
    db: {
      provider: 'postgresql',
      url: process.env.DATABASE_URL || 'postgresql://postgres:Admin@123@localhost:${DB_PORT}/${DB_NAME}',
    },
  },
});
`;
fs.writeFileSync(path.join(backendStaged, 'prisma.config.ts'), prismaConfigContent);
console.log('   ✅ prisma.config.ts created');

console.log('📁 Creating Prisma version file...');
fs.writeFileSync(path.join(backendStaged, '.prisma-version'), '5.22.0');
console.log('   ✅ .prisma-version created');

console.log('📁 Creating .env file...');
const envContent = `DATABASE_URL=postgresql://postgres:Admin@123@localhost:${DB_PORT}/${DB_NAME}
PORT=3001
NODE_ENV=production
JWT_SECRET=your-secret-key
JWT_EXPIRES_IN=24h
`;
fs.writeFileSync(path.join(backendStaged, '.env'), envContent);
console.log('   ✅ .env created');

console.log('\n✅ Staging complete!');
console.log(`   Staged at: ${STAGED_DIR}`);
console.log(`   Prisma & DB driver installed: ${verified ? '✅ YES' : '⚠️  INCOMPLETE'}`);
console.log('');
