function base64UrlJson(value: object): string {
  return btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/**
 * Builds a JWT-shaped string for UI tests. The signature is fake: the browser never
 * verifies it, it only reads the expiry. The backend still checks every request.
 */
export function fakeJwt(expiresInSeconds: number, role: 'user' | 'admin' = 'user'): string {
  const nowInSeconds = Math.floor(Date.now() / 1000)
  const header = base64UrlJson({ alg: 'HS256', typ: 'JWT' })
  const payload = base64UrlJson({
    sub: '64b7f0c2a1b2c3d4e5f60718',
    role,
    iat: nowInSeconds,
    exp: nowInSeconds + expiresInSeconds,
  })
  return `${header}.${payload}.fake-signature`
}
