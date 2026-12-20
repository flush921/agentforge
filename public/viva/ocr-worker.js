// Only this OCR worker loads the two bundled languages. Serving gzipped data
// as JSON keeps embedded browsers from diverting .gz files to a download UI.
const localFetch = self.fetch.bind(self)
self.fetch = async (resource, options) => {
  const url = new URL(typeof resource === 'string' ? resource : resource.url, self.location.href)
  if (
    url.origin !== self.location.origin ||
    !/^\/readers\/(chi_sim|eng)\.traineddata\.gz$/.test(url.pathname)
  )
    return localFetch(resource, options)
  const response = await localFetch(url.pathname + '.json', options)
  if (!response.ok) throw Error('Language pack unavailable')
  const { data } = await response.json()
  const raw = atob(data)
  const bytes = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
  if (bytes[0] !== 31 || bytes[1] !== 139) throw Error('Invalid language pack')
  return new Response(bytes)
}
self.importScripts('/readers/ocr.min.js')
