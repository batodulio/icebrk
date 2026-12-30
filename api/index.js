// The whole IceBrk API as one Vercel Function. vercel.json rewrites every
// /api/* request here, and the Express app routes on the original path.
import app from '../server/app.js'

export default app
