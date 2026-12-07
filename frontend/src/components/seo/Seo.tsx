import { useEffect } from 'react'

type JsonLd = Record<string, unknown> | Record<string, unknown>[]

interface SeoProps {
  title: string
  description: string
  path?: string
  image?: string
  noIndex?: boolean
  jsonLd?: JsonLd
}

function setMeta(attribute: 'name' | 'property', key: string, content: string) {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`)
  if (!element) {
    element = document.createElement('meta')
    element.setAttribute(attribute, key)
    document.head.append(element)
  }
  element.content = content
}

function absoluteUrl(path: string) {
  return new URL(path, window.location.origin).href
}

export function Seo({ title, description, path, image = '/trek-covers/kalu-waterfall-v1.jpg', noIndex = false, jsonLd }: SeoProps) {
  useEffect(() => {
    const canonical = absoluteUrl(path ?? window.location.pathname)
    const socialImage = absoluteUrl(image)
    const robots = noIndex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'

    document.title = title
    setMeta('name', 'description', description)
    setMeta('name', 'robots', robots)
    setMeta('name', 'googlebot', robots)
    setMeta('property', 'og:title', title)
    setMeta('property', 'og:description', description)
    setMeta('property', 'og:type', 'website')
    setMeta('property', 'og:url', canonical)
    setMeta('property', 'og:image', socialImage)
    setMeta('property', 'og:image:alt', 'TravelBuddy treks and outdoor experiences in the Sahyadri')
    setMeta('property', 'og:locale', 'en_IN')
    setMeta('property', 'og:site_name', 'TravelBuddy Tours & Treks')
    setMeta('name', 'twitter:card', 'summary_large_image')
    setMeta('name', 'twitter:title', title)
    setMeta('name', 'twitter:description', description)
    setMeta('name', 'twitter:image', socialImage)

    let canonicalLink = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    if (!canonicalLink) {
      canonicalLink = document.createElement('link')
      canonicalLink.rel = 'canonical'
      document.head.append(canonicalLink)
    }
    canonicalLink.href = canonical

    let schema = document.head.querySelector<HTMLScriptElement>('script#seo-jsonld')
    if (jsonLd) {
      if (!schema) {
        schema = document.createElement('script')
        schema.id = 'seo-jsonld'
        schema.type = 'application/ld+json'
        document.head.append(schema)
      }
      schema.textContent = JSON.stringify(jsonLd)
    } else {
      schema?.remove()
    }
  }, [description, image, jsonLd, noIndex, path, title])

  return null
}
