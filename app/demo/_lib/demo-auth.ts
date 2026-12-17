export const DEMO_OPERATOR_NAME = "Salem Saberhagen"
export const DEMO_OPERATOR_AVATAR = "/demo-avatar.jpg"
export const DEMO_SIGNED_OUT_COOKIE = "ashy_demo_signed_out"
export const DEMO_LOGIN_PATH = "/demo/login"

export function markDemoSignedOut(): void {
  if (typeof document === "undefined") return
  document.cookie = `${DEMO_SIGNED_OUT_COOKIE}=1; path=/; SameSite=Lax`
}

export function clearDemoSignedOut(): void {
  if (typeof document === "undefined") return
  document.cookie = `${DEMO_SIGNED_OUT_COOKIE}=; path=/; max-age=0; SameSite=Lax`
}
