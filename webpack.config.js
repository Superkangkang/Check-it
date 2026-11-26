const path = require('path');
const CopyWebpackPlugin = require('copy-webpack-plugin');

module.exports = {
  entry: {
    background: './src/background.ts',
    'content-script': './src/content-script.ts',
    preview: './src/preview.tsx',
    workspace: './src/workspace.tsx',
    options: './src/options.tsx',
    'settings-demo': './src/settings-demo.tsx',
  },
  output: {
    path: path.resolve(__dirname, 'dist'),
    filename: '[name].js',
    clean: true,
  },
  module: {
    rules: [
      {
        test: /\.tsx?$/,
        use: 'ts-loader',
        exclude: /node_modules/,
      },
      {
        test: /\.css$/,
        use: ['style-loader', 'css-loader'],
      },
    ],
  },
  resolve: {
    extensions: ['.tsx', '.ts', '.js'],
  },
  plugins: [
    new CopyWebpackPlugin({
      patterns: [
        { from: 'manifest.json', to: '.' },
        { from: 'icons', to: 'icons' },
        { from: 'fonts/variable', to: 'fonts' },
        { from: 'dev/preview.html', to: 'preview.html' },
        { from: 'dev/workspace.html', to: 'workspace.html' },
        { from: 'dev/options.html', to: 'options.html' },
        { from: 'dev/settings-demo.html', to: 'settings-demo.html' },
        { from: 'src/hairline/kernel.js', to: 'hairline-kernel.js' },
      ],
    }),
  ],
};
