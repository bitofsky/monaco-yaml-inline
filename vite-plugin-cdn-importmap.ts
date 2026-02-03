import type { Plugin } from 'vite'
import { readFileSync } from 'fs'
import { resolve } from 'path'

interface CdnImportmapOptions {
  /** CDN base URL (default: https://esm.sh) */
  cdnBase?: string
  /** CDN에 포함할 패키지 목록 (버전은 package.json에서 자동 추출) */
  packages: string[]
}

export function cdnImportmap(options: CdnImportmapOptions): Plugin[] {
  const cdnBase = options.cdnBase ?? `https://esm.sh`
  let isBuild = false
  let deps: Record<string, string> = {}

  const entries = options.packages.map((entry) => {
    const useStarPrefix = entry.startsWith(`*`)
    const withoutStar = useStarPrefix ? entry.slice(1) : entry
    const [name, externalStr] = withoutStar.split(`?`)
    const externals = externalStr?.split(`,`).filter(Boolean) ?? []

    return {
      name,
      externals,
      useStarPrefix,
    }
  })

  function getBasePackageName(name: string): string {
    return name.startsWith(`@`)
      ? name.split(`/`).slice(0, 2).join(`/`)
      : name.split(`/`)[0]
  }

  function getVersion(basePkg: string): string | null {
    const pkgVersion = deps[basePkg]
    if (!pkgVersion) {
      console.warn(`[cdn-importmap] ${basePkg}: not found in dependencies`)
      return null
    }
    return pkgVersion.replace(/^[\^~]/, ``)
  }

  function buildCdnUrl(id: string, entry: { name: string; externals: string[]; useStarPrefix: boolean }): string | null {
    const basePkg = getBasePackageName(id)
    const version = getVersion(basePkg)
    if (!version) return null

    const slashIndex = id.startsWith(`@`)
      ? id.indexOf(`/`, id.indexOf(`/`) + 1)
      : id.indexOf(`/`)

    const subpath = slashIndex > 0 ? id.slice(slashIndex) : ``
    const prefix = entry.useStarPrefix ? `*` : ``
    let url = `${cdnBase}/${prefix}${basePkg}@${version}${subpath}`

    if (entry.externals.length) {
      const sep = url.includes(`?`) ? `&` : `?`
      url += `${sep}external=${entry.externals.join(`,`)}`
    }

    return url
  }

  function isAssetRequest(id: string): boolean {
    return /\.(css|less|sass|scss|styl|stylus)(\?|$)/.test(id)
  }

  const prePlugin: Plugin = {
    name: `vite-plugin-cdn-importmap`,
    enforce: `pre`,
    config(_config, { command }) {
      isBuild = command === `build`
    },
    resolveId(id, importer, options) {
      if (isBuild) return null
      const isScan = !!(options && `scan` in options && (options as { scan?: boolean }).scan)
      if (isScan) return null
      if (options?.isEntry) return null
      if (!importer) return null
      if (isAssetRequest(id)) return null

      const match = entries
        .filter((entry) => {
          if (entry.name.endsWith(`/`)) return id.startsWith(entry.name)
          return id === entry.name || id.startsWith(`${entry.name}/`)
        })
        .sort((a, b) => b.name.length - a.name.length)[0]

      if (!match) return null

      const url = buildCdnUrl(id, match)
      if (!url) return null

      return { id: url, external: true }
    },
    transformIndexHtml(html) {
      const imports: Record<string, string> = {}

      for (const entry of entries) {
        const url = buildCdnUrl(entry.name, entry)
        if (!url) continue
        imports[entry.name] = url
      }

      const importmap = JSON.stringify({ imports }, null, 2)
      const script = `<script type="importmap">\n${importmap}\n    </script>`

      return html.includes(`<script type="importmap">`)
        ? html.replace(/<script type="importmap">[\s\S]*?<\/script>/, script)
        : html.replace(`</head>`, `    ${script}\n  </head>`)
    },
  }

  const postPlugin: Plugin = {
    name: `vite-plugin-cdn-importmap:config`,
    enforce: `post`,
    configResolved() {
      const pkg = JSON.parse(readFileSync(resolve(process.cwd(), `package.json`), `utf-8`))
      deps = pkg.dependencies || {}
    },
  }

  return [prePlugin, postPlugin]
}

export default cdnImportmap
