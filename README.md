# 야밤 너구리단

휴대폰 브라우저에서 하는 3인칭 3D 너구리 도둑 게임입니다. 설치와 서버가 필요 없습니다.

플레이: https://developer9215.github.io/raccoon-heist/ (`main`에 푸시하면 자동 배포)

```
npm install
npm run dev     # 같은 와이파이의 휴대폰에서 화면에 나온 Network 주소로 접속
npm test        # 게임 규칙과 미션 클리어 가능 여부 검증
npm run build   # dist/index.html 파일 하나로 빌드
```

| 파일 | 역할 |
|---|---|
| `src/levels.js` | 미션, 방 구조, 가구·물건 배치, 목표 |
| `src/things.js`, `src/furniture.js` | 가구의 크기와 모델 |
| `src/sim.js` | 게임 규칙, AI, 속도와 가격 |
| `src/render.js` | 3인칭 카메라와 화면 |
| `src/world.js` | 집, 마당, 동네 |
| `src/mess.js` | 엎어지는 가구, 쏟아지는 물건, 발자국 |
| `src/models.js`, `src/sdf.js`, `src/textures.js` | 캐릭터·물건 모델과 질감 |
| `src/main.js` | 터치 조작, 메뉴, 저장 |

새 미션은 `src/levels.js`에 맵을 추가하면 됩니다. 기획은 `docs/specs/raccoon-heist.md`에 있습니다.
