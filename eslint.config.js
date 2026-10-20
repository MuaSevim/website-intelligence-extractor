import tseslint from 'typescript-eslint';
export default tseslint.config({ ignores: ['dist/**', 'node_modules/**', 'exports/**', 'artifacts/**'] }, ...tseslint.configs.recommended);
