/** Stub do createIsomorphicFn para a fixture rodar no navegador sem o runtime do TanStack Start. */
export function createIsomorphicFn() {
  return {
    server() {
      return {
        client(clientFn: (...args: unknown[]) => unknown) {
          return (...args: unknown[]) => clientFn(...args);
        },
      };
    },
  };
}
