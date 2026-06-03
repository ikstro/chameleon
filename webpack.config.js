const path = require('path');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const InlineChunkHtmlPlugin = require('react-dev-utils/InlineChunkHtmlPlugin');
const CopyWebpackPlugin = require('copy-webpack-plugin');
const { CleanWebpackPlugin } = require('clean-webpack-plugin');
const fs = require('fs');

module.exports = (env, argv) => {
  const isProduction = argv.mode === 'production';
  
  return {
    mode: isProduction ? 'production' : 'development',
    
    // Добавим devtool для удобства отладки в разработке
    devtool: isProduction ? false : 'inline-source-map',
    
    entry: {
      ui: './src/ui.tsx',
    },
    
    module: {
      rules: [
        // Rule for TypeScript
        {
          test: /\.tsx?$/,
          use: 'ts-loader',
          exclude: /node_modules/,
        },
        // Rule for JavaScript/React
        {
          test: /\.jsx?$/,
          exclude: /node_modules/,
          use: {
            loader: 'babel-loader',
            options: {
              presets: ['@babel/preset-env', '@babel/preset-react'],
            },
          },
        },
        // Rule for CSS modules
        {
          test: /\.module\.css$/,
          use: [
            'style-loader',
            {
              loader: 'css-loader',
              options: {
                modules: true,
              },
            },
          ],
        },
        // Rule for regular CSS
        {
          test: /\.css$/,
          exclude: /\.module\.css$/,
          use: ['style-loader', 'css-loader'],
        },
        // Добавим поддержку изображений
        {
          test: /\.(png|svg|jpg|jpeg|gif)$/i,
          type: 'asset/resource',
        },
      ],
    },
    
    resolve: {
      extensions: ['.tsx', '.ts', '.jsx', '.js'],
      // Добавим алиасы для удобства импортов
      alias: {
        '@components': path.resolve(__dirname, 'src/components'),
        '@styles': path.resolve(__dirname, 'src/styles'),
        '@utils': path.resolve(__dirname, 'src/utils'),
        '@pages': path.resolve(__dirname, 'src/pages'),
        '@store': path.resolve(__dirname, 'src/store'),
      },
    },
    
    output: {
      filename: '[name].js',
      path: path.resolve(__dirname, 'dist'),
      publicPath: '/',
    },
    
    plugins: [
      // Очистка dist директории перед сборкой
      new CleanWebpackPlugin(),
      
      // Генерация HTML с внедренными скриптами
      new HtmlWebpackPlugin({
        template: './src/index.html',
        filename: 'ui.html',
        chunks: ['ui'],
        cache: false,
        minify: isProduction ? {
          removeComments: true,
          collapseWhitespace: true,
          removeRedundantAttributes: true,
          useShortDoctype: true,
          removeEmptyAttributes: true,
          removeStyleLinkTypeAttributes: true,
          keepClosingSlash: true,
          minifyJS: true,
          minifyCSS: true,
          minifyURLs: true,
        } : false,
      }),
      
      // Встраивание JS в HTML для Figma
      new InlineChunkHtmlPlugin(HtmlWebpackPlugin, [/ui/]),
      
      // Копирование необходимых файлов
      new CopyWebpackPlugin({
        patterns: [
          { 
            from: "code.js", 
            to: "code.js",
            transform(content) {
              // Копируем без минификации
              return content;
            }
          }
        ]
      }),
      
      // Кастомный плагин для финальной проверки и исправления code.js
      {
        apply: (compiler) => {
          compiler.hooks.afterEmit.tap('FixCodeJs', (compilation) => {
            const codePath = path.resolve(__dirname, 'dist', 'code.js');
            try {
              // Читаем исходный файл code.js
              const originalCode = fs.readFileSync(path.resolve(__dirname, 'code.js'), 'utf8');
              // Записываем его в dist/code.js без изменений
              fs.writeFileSync(codePath, originalCode);
              console.log('✅ code.js successfully copied without minification');
            } catch (error) {
              console.error('❌ Error fixing code.js:', error);
            }
          });
        }
      }
    ],
    
    // Опции оптимизации для продакшена
    optimization: {
      minimize: isProduction,
    },
  };
}; 