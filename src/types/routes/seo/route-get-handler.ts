/** O `GET` de um `server.handlers` de rota. */
export type RouteGetHandler = () => Promise<Response> | Response;
