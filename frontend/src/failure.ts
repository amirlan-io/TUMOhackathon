export class Failure extends Error {
  constructor(public status: number) {
    super("Request failed");
  }
}
