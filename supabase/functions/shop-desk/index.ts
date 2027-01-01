import { createShopDeskHandler } from "../_shared/shopDeskEndpoint.ts";

Deno.serve(createShopDeskHandler(name => Deno.env.get(name)));
