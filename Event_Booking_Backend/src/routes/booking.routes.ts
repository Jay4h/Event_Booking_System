import { Router } from "express";
import { cancel, listMine } from "../controllers/booking.controller.js";
import { requireAuth } from "../middleware/requireAuth.js";

export const bookingRouter = Router();

// Any signed-in user can see and cancel their own bookings.
// Booking itself lives on the events router: POST /api/events/:id/book.
bookingRouter.use(requireAuth);

bookingRouter.get("/me", listMine);
bookingRouter.post("/:id/cancel", cancel);
