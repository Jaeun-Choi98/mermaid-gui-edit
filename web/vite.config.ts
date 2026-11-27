import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// 빌드 결과물은 Go 서버가 SpaHandlerRoot 로 서빙한다 (cmd/server/build).
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: "../cmd/server/build",
    emptyOutDir: true,
  },
  server: {
    // 개발 중에는 API 요청을 로컬 Go 서버로 넘긴다.
    proxy: {
      "/api": "http://localhost:8080",
    },
  },
});
