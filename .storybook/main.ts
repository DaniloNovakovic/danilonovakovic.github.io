import type { StorybookConfig } from '@storybook/react-vite';

const config: StorybookConfig = {
  stories: [
    '../src/shared/ui/**/*.stories.@(ts|tsx)',
    '../src/game/realWorld/blockout/**/*.stories.@(ts|tsx)',
    '../src/game/realWorld/flight/**/*.stories.@(ts|tsx)'
  ],
  addons: ['@storybook/addon-docs'],
  framework: {
    name: '@storybook/react-vite',
    options: {}
  }
};

export default config;
