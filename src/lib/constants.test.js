import { sendAllCheck } from "./constants";

test("Send all: up to 30 goes, a bigger list asks first, everything on the map is blocked", () => {
  expect(sendAllCheck(0)).toBe("block");
  expect(sendAllCheck(1)).toBe("ok");
  expect(sendAllCheck(30)).toBe("ok");
  expect(sendAllCheck(31)).toBe("warn");
  expect(sendAllCheck(500)).toBe("warn");
  expect(sendAllCheck(501)).toBe("block");
});
