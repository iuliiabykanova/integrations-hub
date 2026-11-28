// *.module.css files are CSS Modules (see css-loader options in webpack.config.mjs):
// the default export maps local class names to generated, collision-free ones.
declare module '*.module.css' {
  const classes: Readonly<Record<string, string>>;
  export default classes;
}

// Plain .css files are global stylesheets imported for side effects only.
declare module '*.css';
