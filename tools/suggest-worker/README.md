# 수정 제안 받는 서버 (Cloudflare Worker + D1)

편집기(`/write/`)의 「제안 보내기」가 깃허브 계정 없이 동작하게 해 주는 작은 서버입니다.
배포하지 않아도 편집기는 동작합니다. 그때는 제안이 깃허브 이슈 창으로 넘어갑니다.

## 배포 (한 번만)

```bash
cd tools/suggest-worker
npx wrangler d1 create compactness-suggest     # 나온 database_id를 wrangler.toml에 적는다
npx wrangler secret put ADMIN_KEY              # 제안함을 여는 관리 열쇠. 길고 무작위인 값
npx wrangler deploy                            # 주소가 나온다: https://compactness-suggest.<계정>.workers.dev
```

표는 처음 호출될 때 저절로 만들어집니다.

## 사이트에 연결

`_config.yml`에 한 줄을 넣고 push합니다.

```yaml
suggest_api: "https://compactness-suggest.<계정>.workers.dev"
```

그다음 `/write/` 아래쪽 「사이트 주인 설정」에 관리 열쇠를 넣으면 「받은 제안」이 보입니다.

## 남용 막기

한 접속 주소에서 한 시간에 10건까지만 받습니다. 접속 주소는 알아볼 수 없게 바꾼 값으로만, 그날 하루 구분용으로 저장합니다.
광고가 몰리면 Cloudflare Turnstile을 붙이는 것을 권합니다.
