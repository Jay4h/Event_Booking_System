import { Router } from "express";
import { book } from "../controllers/booking.controller.js";
import { addSeats, create, list, remove, search, show, update } from "../controllers/event.controller.js";
import { requireAdmin } from "../middleware/requireAdmin.js";
import { requireAuth } from "../middleware/requireAuth.js";

export const eventRouter = Router();

// Every events endpoint needs a signed-in user.
eventRouter.use(requireAuth);

eventRouter.get("/", list);
// Registered before "/:id" routes so "search" is never read as an id.
eventRouter.get("/search", search);
eventRouter.get("/:id", show);

// Any signed-in user can book tickets.
eventRouter.post("/:id/book", book);

// Managing events is admin-only.
eventRouter.post("/", requireAdmin, create);
eventRouter.put("/:id", requireAdmin, update);
eventRouter.delete("/:id", requireAdmin, remove);
eventRouter.post("/:id/add-seats", requireAdmin, addSeats);
