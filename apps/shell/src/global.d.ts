// Every .css file is a CSS Module (see css-loader options in webpack.config.mjs):
// the default export maps local class names to generated, collision-free ones.
declare module '*.css' {
  const classes: Readonly<Record<string, string>>;
  export default classes;
}
