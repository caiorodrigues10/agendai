import test from 'node:test';
import assert from 'node:assert/strict';
import { checkFile } from './check-architecture.mjs';

test('detects imports, re-exports and lazy loads that invert a layer', () => {
  const cases = [
    ['src/infra/api.ts', "import { x } from '@/contexts/AuthContext'"],
    ['src/infra/sub/api.ts', "export * from '../../hooks/useAuth'"],
    ['src/features/checkout/Main.tsx', "const load = () => import('../../pages/Checkout')"],
    ['src/components/ui/Card.tsx', "import type { User } from '../../infra/usersApi'"],
    ['src/components/domain/Price.tsx', "import { money } from '@/features/products/money'"],
    ['src/components/infra/Guard.tsx', "import { Page } from '../../pages/Denied'"],
    ['src/components/patterns/Tab.tsx', "import '../../features/checkout'"],
  ];
  for (const [file, source] of cases) {
    assert.equal(checkFile(file, source).length, 1, file);
  }
});

test('allows the UI to use shared models and pages to compose features', () => {
  assert.deepEqual(checkFile('src/pages/Checkout.tsx', "export * from '@/features/checkout'"), []);
  assert.deepEqual(checkFile('src/components/ui/Button.tsx', "import { x } from '@/utils/cn'"), []);
  assert.deepEqual(checkFile('src/infra/service.ts', "import './apiClient'"), []);
  assert.deepEqual(checkFile('src/infra/service.ts', "// import '@/features/x'"), []);
  assert.deepEqual(checkFile('src/infra/service.test.ts', "import '@/features/x'"), []);
});
