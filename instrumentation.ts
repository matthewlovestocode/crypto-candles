/** Next.js runs this once, when the server starts. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NODE_ENV === "production") {
    const { startUp } = await import("./lib/server/startup");
    startUp();
  }
}
