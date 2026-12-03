import { neraConfig } from '@nera-static/test-utils/vitest'

export default neraConfig({
    // the sites are scaffolded once, before the test files
    globalSetup: ['test/global-setup.js'],
    // every build test runs the real CLI four times
    testTimeout: 60000,
})
