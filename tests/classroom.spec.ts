import { expect, test } from "@playwright/test";

test("old classroom links open the real workspace without simulated data", async ({ page }) => {
  await page.goto("/?mode=classroom&scenario=split");
  await expect(page.getByRole("heading", { name: "장보기 계획", exact: true })).toBeVisible();
  await expect(page).not.toHaveURL(/classroom|scenario=/);
  await expect(page.getByText("담은 상품이 없어요")).toBeVisible();
  await expect(page.getByText(/과제 체험|예시 목록으로 체험/)).toHaveCount(0);
  await expect(page.getByRole("note")).toContainText("최근 24시간");
});

test("a real store and product can be recorded locally and compared", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "상품 고르기" }).click();
  await page.getByRole("button", { name: "상품 직접 등록" }).click();
  let dialog = page.getByRole("dialog", { name: "상품 직접 등록" });
  await dialog.getByLabel("상품명·용량").fill("현장 확인 상품 1L");
  await dialog.getByLabel("제조사").fill("확인 제조사");
  await dialog.getByLabel("분류").selectOption("유제품");
  await dialog.getByRole("button", { name: "등록하고 장바구니에 담기" }).click();
  await page.getByRole("navigation", { name: "주요 메뉴" }).getByRole("button", { name: "주변 매장" }).click();
  await page.getByRole("button", { name: "매장 직접 등록" }).click();
  dialog = page.getByRole("dialog", { name: "매장 직접 등록" });
  await dialog.getByLabel("매장명").fill("확인 매장");
  await dialog.getByLabel("매장 주소").fill("시흥시 은계중앙로");
  await dialog.getByRole("button", { name: "현재 장보기 위치 사용" }).click();
  await dialog.getByRole("button", { name: "매장 저장" }).click();
  await expect(page.locator(".store-entry.expanded")).toContainText("확인 매장");
  await page.getByRole("button", { name: "가격·재고 직접 확인" }).click();
  dialog = page.getByRole("dialog", { name: "매장 정보 직접 확인" });
  await dialog.getByLabel("재고 상태").selectOption("available");
  await dialog.getByLabel("확인한 판매가").fill("4321");
  await dialog.getByRole("button", { name: "확인 정보 저장" }).click();
  await expect(dialog.getByRole("status")).toContainText("저장했습니다");
  await dialog.getByRole("button", { name: "닫기" }).click();
  await page.getByRole("navigation", { name: "주요 메뉴" }).getByRole("button", { name: "장바구니" }).click();
  await expect(page.locator(".cart-item")).toContainText("4,321원");
  await page.reload();
  await expect(page.locator(".cart-item")).toContainText("4,321원");
  await page.getByRole("button", { name: "직접 등록 자료 관리" }).click();
  dialog = page.getByRole("dialog", { name: "직접 등록 자료 관리" });
  await dialog.getByRole("button", { name: /현장 확인 상품 1L 삭제/ }).click();
  await dialog.getByRole("button", { name: "삭제 확인" }).click();
  await dialog.getByRole("button", { name: /확인 매장.*삭제/ }).click();
  await dialog.getByRole("button", { name: "삭제 확인" }).click();
  await dialog.getByRole("button", { name: "닫기" }).click();
  await expect(page.getByText("담은 상품이 없어요")).toBeVisible();
});

test("merchant registration requires a connected server", async ({ page }) => {
  await page.goto("/?mode=merchant");
  await expect(page.getByText(/매장 자료 서버가 연결되지 않았어요/)).toBeVisible();
  await expect(page.getByRole("button", { name: /모의|체험/ })).toHaveCount(0);
});
