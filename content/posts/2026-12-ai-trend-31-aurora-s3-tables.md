---
title: "12/2 Aurora PostgreSQL → S3 Tables 연동(프리뷰) — 운영 DB 변경을 몇 분 안에 Iceberg 표로, 복제 파이프라인을 DB가 맡을 때 데이터 팀이 볼 것"
date: "2026-12-07"
summary: "AWS가 Aurora PostgreSQL의 변경 내용을 몇 분 안에 S3 Tables의 Apache Iceberg 표로 복제하는 관리형 연동을 프리뷰로 내놓았습니다. 직접 만들던 CDC 파이프라인을 DB가 맡게 될 때 데이터 팀이 확인해야 할 일관성·스키마 변경·민감 정보·관제 항목을 공식 문서 기준으로 정리했습니다."
tags: [이슈 분석, 데이터 엔지니어링, CDC]
series: ai-trend
episode: 31
next_topic: "#32 12/7 'Interoperable Context' 공동 서한 — 에이전트가 쓰는 지식·스킬·지시문을 어느 에이전트에서든"
---

> **한 줄 요약** — #29에서 OceanBase는 운영 DB·웨어하우스·레이크를 **한 엔진으로 합치는** 길을 택했습니다. 12월 2일 AWS가 프리뷰로 내놓은 **Aurora PostgreSQL → Amazon S3 Tables 연동**은 반대쪽 길입니다. 엔진은 그대로 나누어 두고, 운영 DB의 변경을 **몇 분 안에 개방형 Iceberg 표로 복제하는 일**을 DB가 직접 맡습니다. #28에서 본 Athena 같은 분석 엔진과 에이전트는 그 Iceberg 표를 읽습니다. 데이터 팀이 직접 만들던 CDC 파이프라인 한 단계가 관리형 기능으로 바뀌는 셈이라, 무엇이 자동이 되고 무엇이 여전히 사람 몫인지를 문서 기준으로 정리했습니다.

## 핵심 개념

- **CDC(변경 데이터 캡처)**: 표 전체를 매번 다시 복사하지 않고, 커밋된 삽입·수정·삭제만 골라 다른 곳에 반영하는 방식입니다. 보통 처음에 전체를 한 번 복사하고(초기 동기화), 그다음부터 변경분만 흘려보냅니다.
- **Apache Iceberg 표**: 파일(Parquet 등) 위에 '어느 시점에 어떤 파일이 표를 이루는지'를 기록한 메타데이터를 얹은 개방형 표 형식입니다. 커밋마다 스냅샷이 남아 여러 엔진(Athena, EMR, Spark, Trino 등)이 같은 표를 읽을 수 있습니다.
- **S3 Tables**: AWS가 Iceberg 표를 관리형으로 저장하는 S3의 '표 버킷'입니다. 압축(compaction)과 스냅샷 관리를 AWS가 맡습니다.
- **비유**: 가게 장부(운영 DB)를 매일 밤 통째로 복사해 본사에 보내던 것을, 장부에 한 줄이 적힐 때마다 몇 분 안에 본사 사본에도 같은 줄이 적히게 바꾼 것과 비슷합니다. 다만 장부가 여러 권이면, 권마다 따로 옮겨 적기 때문에 잠깐씩 권끼리 시점이 어긋날 수 있습니다.

## 지금 무슨 일이 일어나고 있나

- **발표(12월 2일, 프리뷰).** AWS What's New에 따르면, Aurora PostgreSQL 클러스터와 대상 S3 표 버킷, 복제할 표를 고르면 초기 동기화 뒤 삽입·수정·삭제와 스키마 변경을 **몇 분 안에** Iceberg 표로 복제합니다. 발표문은 "여러분과 AI 에이전트가 변경 몇 분 뒤의 운영 데이터를 분석할 수 있다"고 쓰고, 읽는 쪽으로 Athena·EMR과 Iceberg 호환 엔진을 꼽았습니다.
- **대상 버전·리전.** Aurora PostgreSQL 16.4·17.4·18.3 이상, 두 서비스가 함께 있는 모든 상용 리전입니다. 프로비저닝 클러스터와 Aurora Serverless 모두 됩니다.
- **비용(프리뷰 기준).** 프리뷰 동안 변경분 복제 자체는 과금하지 않습니다. 초기 동기화의 Aurora 내보내기 요금, 변경 기록에 드는 Aurora I/O·스토리지, S3 Tables 저장·압축 요금은 정상 요금입니다. 정식 출시 뒤 요금은 아직 나오지 않았습니다.
- **같은 주의 흐름.** re:Invent 직전인 11월 29일 AWS는 20개 서비스의 메타데이터를 100개 넘는 읽기 전용 Iceberg 표(시스템 테이블)로 내놓는다고도 발표했습니다. 운영 데이터와 메타데이터를 모두 Iceberg 표로 모아 여러 엔진과 에이전트가 읽게 하는 방향이 이어집니다.
- **확인 범위.** AWS What's New 발표문과 Aurora 사용자 가이드의 S3 Tables 연동 문서(개요·데이터 규칙·스키마 변경·데이터 형식 대응·관제·삭제 페이지)를 직접 열어 확인했습니다. 표 제한 사항 전용 페이지와 할당량 페이지는 읽지 않았습니다. 프리뷰 문서라 정식 출시 때 바뀔 수 있습니다.

## 동작 구조

```text
Aurora PostgreSQL (운영)
  │ 1) 초기 동기화: 고른 표의 스냅샷을 복사(데이터 규칙으로 걸러서)
  │ 2) 변경분 복제: 커밋된 트랜잭션마다 변경 기록 → 대상에 반영
  ▼
S3 표 버킷 ── 원본 DB 하나 = 네임스페이스 하나, 표 하나 = Iceberg V2 표 하나
  │            (표 안에서는 트랜잭션 단위로 일관, 표끼리는 결국 일관)
  ├─ Athena · EMR · 기타 Iceberg 엔진 → 대시보드·리포트·에이전트 조회
  └─ integrations_metadata 네임스페이스의 상태 표 + CloudWatch 지표 → 관제
```

문서에 나온 동작을 정리하면 이렇습니다.

| 항목 | 문서 내용 |
|---|---|
| 일관성 | 표 하나는 트랜잭션 단위로 일관(반쯤 적용된 트랜잭션은 보이지 않음). 표끼리는 각자 따로 커밋되므로 **결국 일관(eventually consistent)** |
| 자동 반영 스키마 변경 | 기본값 없는 nullable 열 추가, 키가 아닌 열 삭제, 열 이름 변경, 호환되는 형식 넓히기(INTEGER→BIGINT), 표 생성·삭제·비우기 |
| 표 다시 동기화(resync) | 기본값·NOT NULL·identity 열 추가, 호환되지 않는 형식 변경, 표·스키마 이름 변경 등 |
| 표가 실패하는 경우 | 기본 키가 없는 표, 기본 키 열 삭제, 파티션 표·unlogged 표, PostGIS·enum·range 같은 형식, NUMERIC의 NaN·Infinity 값 |
| 민감 정보 | 데이터 규칙으로 열을 빼면 이후에는 복제되지 않지만, **이미 복제된 이전 Iceberg 스냅샷에는 남아 있음**. 원본의 마스킹 정책은 복제 데이터에 적용되지 않음 |
| 관제 | 지표 ReplicationLag(초)·IntegrationHealthy(0/1)·TablesErrored 등, 표별 상태(SYNCED·RESYNC_REQUIRED·FAILED…)를 담은 상태 표, RDS 이벤트 |

관제는 상태 표를 SQL로 읽는 방식이 됩니다. 상태 표 이름에는 연동 ID가 붙습니다.

```sql
-- 동기화가 끝나지 않았거나 실패한 표 찾기
SELECT source_table_name,
       target_table_current_state,
       status_reason
FROM integrations_metadata.integration_table_status_<연동ID>
WHERE target_table_current_state <> 'SYNCED';
```

여기에 데이터 팀이 따로 얹어야 할 확인은 '표끼리 시점이 맞는가'입니다. 예를 들어 주문 표와 주문 상세 표를 조인하는 리포트라면, 의사코드로 이런 문지기가 필요합니다.

```python
lag = cloudwatch.max("ReplicationLag", integration_id)   # 초
stale = [t for t in tables if t.state != "SYNCED"]
if stale or lag > LAG_LIMIT_SEC:
    mark_report("보류", reason=stale or f"지연 {lag}s")   # 숫자를 내지 않음
else:
    run_report()   # 기준 시각 = now - lag 를 리포트에 함께 표시
```

## 왜 중요한가 / 한계

**데이터 일에서 달라지는 것**

- **직접 운영하던 단계 하나가 사라집니다.** AWS 블로그에도 Debezium과 Firehose로 Aurora PostgreSQL에서 S3 Tables로 CDC를 직접 구성하는 방법이 있습니다. 이제는 연결·변경 기록 읽기·Iceberg 쓰기·압축을 DB와 S3 Tables가 맡습니다. 데이터 엔지니어의 일은 '파이프라인을 만드는 일'에서 '복제 범위·규칙을 정하고 상태를 관제하는 일'로 옮겨 갑니다.
- **신선도가 '하루'에서 '몇 분'으로 줄어듭니다.** 밤마다 돌던 적재 배치에 맞춰 짜인 리포트와 지표 정의는, 데이터가 몇 분 단위로 바뀌는 것을 전제로 다시 봐야 합니다. 같은 질문을 두 번 던져도 답이 달라질 수 있으니, 리포트와 에이전트 답변에 '몇 시 기준'을 붙이는 일이 중요해집니다.
- **에이전트가 운영 DB를 직접 두드리지 않아도 됩니다.** 발표문이 에이전트를 직접 언급한 이유로 보입니다. 에이전트의 탐색 쿼리가 운영 DB에 부하를 주는 문제를, 복제본 Iceberg 표를 읽게 해서 피할 수 있습니다. #28에서 본 '에이전트가 쿼리를 수십 번 던지는' 상황과 맞물립니다.

**한계와 주의할 점**

- **표끼리 결국 일관.** 조인하는 표들이 서로 다른 시점일 수 있습니다. 매출 합계와 상세 합계가 잠깐 안 맞는 일이 생길 수 있으므로, 정합성이 중요한 리포트는 위 의사코드처럼 확인을 거쳐야 합니다.
- **민감 정보는 '규칙 변경'만으로 지워지지 않습니다.** 열을 뺀 뒤에도 이전 스냅샷에 남는다고 문서에 적혀 있습니다. 처음부터 제외 규칙을 걸고 시작하고, 이미 들어간 경우의 스냅샷 정리는 따로 계획해야 합니다. 원본 DB의 마스킹 정책도 따라오지 않습니다.
- **모든 표가 되는 것은 아닙니다.** 기본 키 없는 표, 파티션 표, PostGIS 형식 등은 실패합니다. 배열은 JSON 문자열로, MONEY는 decimal(20,3)로 바뀌는 식의 형식 변환도 있어, 분석 쪽 스키마 문서와 테스트를 그에 맞춰야 합니다.
- **스키마 변경이 다시 동기화를 부를 수 있습니다.** NOT NULL 열 추가처럼 흔한 마이그레이션이 표 전체 재동기화를 일으키고, 그동안 지연이 늘 수 있다고 문서에 적혀 있습니다. 앱 개발팀의 마이그레이션 일정과 데이터 팀의 관제가 연결돼야 합니다.
- **프리뷰입니다.** 요금, 제한, 동작이 정식 출시 때 바뀔 수 있습니다.

## 내 프로젝트와 연결

- **API Watch.** 공개 API 22개를 관제하면서 'HTTP 200이어도 오래된 자료'를 따로 판정했습니다. 복제 연동에서도 IntegrationHealthy가 1이라고 끝이 아닙니다. 연동은 정상인데 특정 표만 FAILED일 수 있다고 문서에 나와 있어서, 표 단위 상태와 지연을 함께 봐야 한다는 점이 같습니다.
- **공개 데이터 분석 웨어하우스.** dbt로 SCD 2형 변경 이력을 만들고, 다시 실행해도 같은 결과가 나오게 설계했습니다. Iceberg 스냅샷은 '표가 어느 시점에 어땠는지'를 저장소 수준에서 남기지만, 업무 기준의 변경 이력(언제부터 언제까지 유효했는지)은 여전히 모델링 몫입니다. 재동기화가 일어나도 하류 모델 결과가 흔들리지 않게 하려면, 재실행해도 같은 결과가 나오는 모델이 그대로 필요합니다.
- **데이터 에이전트.** 제 MCP 서버는 LLM에게 읽기 전용 SQL만 허용하고, 답 속 숫자를 조회 결과와 대조합니다. 운영 DB 대신 복제된 Iceberg 표를 읽게 하면 부하 문제는 줄지만, 답이 '몇 분 전 데이터 기준'이라는 사실을 답에 함께 밝히는 장치가 추가로 필요하다고 봅니다.

## 면접 질문

**Q. 운영 DB의 데이터를 분석용 저장소로 몇 분 안에 복제해 주는 관리형 기능을 도입한다면, 데이터 엔지니어로서 무엇을 먼저 확인하겠습니까?**

> 네 가지를 먼저 보겠습니다. 첫째, 일관성 범위입니다. 표 하나만 트랜잭션 단위로 맞고 표끼리는 시점이 어긋날 수 있다면, 조인하는 리포트에 지연과 상태를 확인하는 단계를 넣겠습니다. 둘째, 민감 정보입니다. 제외 규칙을 처음부터 걸고, 이미 복제된 스냅샷이 남는지 확인하겠습니다. 셋째, 지원되지 않는 표와 형식, 재동기화를 일으키는 스키마 변경을 목록으로 만들어 개발팀과 공유하겠습니다. 넷째, 연동 전체가 아니라 표 단위 상태와 지연을 관제하겠습니다.

## 출처

- AWS What's New, [Aurora PostgreSQL now supports integration with Amazon S3 Tables (Preview)](https://aws.amazon.com/about-aws/whats-new/2026/12/aurora-postgresql-s3-tables-preview/) — 2026-12-02 게시, 기능·대상 버전·리전·에이전트 언급
- Amazon Aurora 사용자 가이드, [Integration with Amazon S3 Tables (Preview)](https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/s3tables-integration.html) — 동작 단계, 일관성, 요금 구성. 같은 문서의 하위 페이지([데이터 규칙](https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/s3tables-integration.data-rules.html), [스키마 변경](https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/s3tables-integration.schema-changes.html), [데이터 형식 대응](https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/s3tables-integration.data-type-mapping.html), [관제](https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/s3tables-integration.monitoring.html), [삭제](https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/s3tables-integration.deleting.html))
- AWS What's New, [AWS expands system tables to 20 AWS services and adds analytics visualizations](https://aws.amazon.com/about-aws/whats-new/2026/11/aws-expands-system-tables-20-services/) — 2026-11-29 게시, 메타데이터를 Iceberg 표로 제공
- AWS Big Data Blog, [Real-time CDC from Aurora PostgreSQL to Amazon S3 Tables using Debezium and Firehose](https://aws.amazon.com/blogs/big-data/real-time-cdc-from-aurora-postgresql-to-amazon-s3-tables-using-debezium-and-firehose/) — 직접 구성하는 CDC 방식(비교용)
