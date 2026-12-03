"use client";

import { ProductDemo } from "./product-demo";
import { ReZebraPlannerScreen } from "./rezebra-planner-screen";

export function ReZebraPreview() {
  return <ProductDemo label="План зала и бронирования в Rezebra">
    {(phase) => <ReZebraPlannerScreen phase={phase} />}
  </ProductDemo>;
}
