import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

// Markdown del portal: sin HTML crudo (no hay rehype-raw). Los enlaces externos se abren
// aparte y sin referrer, para que la clave de la URL no viaje a otros sitios.
export function PortalMarkdown({ markdown }: { markdown: string }) {
  return (
    <div className="mdx-prose">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children }) => {
            const externo = typeof href === 'string' && /^https?:\/\//.test(href)
            return externo ? (
              <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>
            ) : (
              <a href={href}>{children}</a>
            )
          },
          table: ({ children }) => (
            <div className="overflow-x-auto"><table>{children}</table></div>
          ),
        }}
      >
        {markdown}
      </ReactMarkdown>
    </div>
  )
}
