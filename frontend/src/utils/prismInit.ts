import Prism from 'prismjs'

// Ensure global Prism is set before language components execute in ESM production bundles
;(window as unknown as { Prism: typeof Prism }).Prism = Prism

export default Prism
