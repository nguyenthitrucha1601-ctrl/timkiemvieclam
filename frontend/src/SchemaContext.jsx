import { createContext, useContext } from "react";

export const SchemaContext = createContext({ legacy: false });
export const useSchema = () => useContext(SchemaContext);
export const legacyWorkTypes = {
  "Toan thoi gian": "Toàn thời gian",
  "Ban thoi gian": "Bán thời gian",
  "Thuc tap": "Thực tập",
  "Tu xa": "Từ xa",
};
