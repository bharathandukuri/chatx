import assert from "node:assert/strict";
import test from "node:test";
import { AxiosError } from "axios";
import { getApiErrorMessage, showApiError } from "./api-error.ts";

test("getApiErrorMessage extracts non-empty server message from AxiosError", () => {
  const axiosErr = new AxiosError("Bad Request", "400", undefined, undefined, {
    status: 400,
    statusText: "Bad Request",
    headers: {},
    config: {} as never,
    data: { message: "Username already taken" },
  });

  assert.equal(
    getApiErrorMessage(axiosErr, "Fallback message"),
    "Username already taken"
  );
});

test("getApiErrorMessage falls back when AxiosError has blank or missing payload message", () => {
  const blankErr = new AxiosError("Server Error", "500", undefined, undefined, {
    status: 500,
    statusText: "Internal Server Error",
    headers: {},
    config: {} as never,
    data: { message: "   " },
  });
  const networkErr = new AxiosError("Network Error", "ERR_NETWORK");

  assert.equal(
    getApiErrorMessage(blankErr, "Something went wrong"),
    "Something went wrong"
  );
  assert.equal(
    getApiErrorMessage(networkErr, "Something went wrong"),
    "Something went wrong"
  );
});

test("getApiErrorMessage falls back for non-Axios errors", () => {
  assert.equal(
    getApiErrorMessage(new Error("boom"), "Request failed"),
    "Request failed"
  );
  assert.equal(
    getApiErrorMessage("unexpected", "Request failed"),
    "Request failed"
  );
  assert.equal(getApiErrorMessage(null, "Request failed"), "Request failed");
});

test("showApiError always invokes error notification for Axios and non-Axios errors", () => {
  const seen: string[] = [];
  const notify = (msg: string) => {
    seen.push(msg);
  };

  const axiosErr = new AxiosError("Forbidden", "403", undefined, undefined, {
    status: 403,
    statusText: "Forbidden",
    headers: {},
    config: {} as never,
    data: { message: "Admins only" },
  });

  showApiError(axiosErr, "Fallback", notify);
  showApiError(new Error("Offline"), "Could not reach server", notify);

  assert.deepEqual(seen, ["Admins only", "Could not reach server"]);
});
