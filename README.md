# 띵클 Think Cloud

갑자기 떠오른 생각을 구름으로 띄워 두고, 정리되면 블랙홀로 보내는 작은 웹앱입니다.

- 생각을 쓰고 그때 기분을 고르면 구름이 되어 하늘에 떠다닙니다.
- 오래 정리하지 못한 생각은 점점 먹구름이 되어 아래로 가라앉습니다.
- 정리된 생각은 구름을 끌어 블랙홀에 넣으면 완전히 사라집니다. 블랙홀을 꾹 누르면 모두 보낼 수 있습니다.

## 개인정보

작성한 생각은 **이 기기의 브라우저 저장소(localStorage)에만** 저장됩니다.
서버나 외부로 보내는 기능이 없고, 보안 정책(CSP)으로 외부 통신도 막혀 있습니다.
이 저장소에는 앱 코드만 있으며, 누구의 생각도 들어 있지 않습니다.

## 개발

```
npm install
npm run dev      # http://localhost:5178
npm run build    # dist/
```

글꼴: [주아](https://fonts.google.com/specimen/Jua), [고운돋움](https://fonts.google.com/specimen/Gowun+Dodum) (SIL Open Font License)
