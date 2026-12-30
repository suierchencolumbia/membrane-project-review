# 膜材项目工作台 API 调用手册

适用版本：`duqing` 分支的内部经理联调版。本文不包含真实访问码或项目材料。

## 1. 第一次调用：用 Postman 跑通

1. **确认地址。** 在启动工作台的同一台电脑上用 `http://127.0.0.1:41873`。若服务没运行，在仓库目录运行 `node --no-warnings server.cjs`，保持终端打开（项目建议 Node.js 24）。`127.0.0.1` 永远指发请求的那台电脑；同事在另一台电脑上不能照抄这个地址，需向管理员取得已部署这版代码的 HTTPS 地址。推送代码不等于部署。
2. **拿到经理访问码。** 本机服务启动后，终端会提示最新的「打开工作台.html」位置。打开它，用项目经理身份进入；跳转地址 `/#` 后面的 64 位字符串就是本次启动的访问码。不要把 `#`、整个链接或空格一起复制。若跳转后地址已经清理，可在本机用文本编辑器打开入口文件，找到 `/#` 后面的值。不要截图、转发、提交或放进共享环境变量。重启或访问码轮换后请取最新入口。
3. **新建 HTTP 请求。** 方法选 `GET`，地址填 `http://127.0.0.1:41873/api/v1/health`；Authorization 选 `Bearer Token`，Token 栏只填访问码（不加 `Bearer`）。若直接填 Headers，则 Key 是 `Authorization`，Value 是 `Bearer ` 加访问码。两种方式选一种即可。
4. **点击 Send。** 状态应为 `200 OK`，Body 中 `ok` 为 `true`。若返回 401，先换成本次启动的经理访问码。若地址拒绝连接，检查服务是否在同一台电脑运行。
5. **拿一个真实项目编号。** 保持 Authorization，改为 `GET /api/v1/projects`、先不填 Params。复制返回 `items[0].project_id`。以下示例的 `MN-2026-104` 是示例编号，务必替换成你刚查到的编号。若 `items: []`，先在工作台导入或载入演练项目。
6. **查详情和进度。** 方法保持 GET，把地址改为 `/api/v1/project/progress`（前面仍要加基础地址），在 Params 新增 `id`，Value 填项目编号。Body 不填。要按简称查，在列表请求的 Params 填 `q=项目简称`，不要自己拼 URL 编码。

GET 只读。POST 用于提交和确认纪要；第一次请只做 `dry_run: true`。浏览器地址栏不能加鉴权头，不适合直接输入 API 地址；跨站网页也没有开放 CORS。

## 2. 接口一览

| 方法和路径 | 用途 | 成功状态 |
| --- | --- | --- |
| GET `/api/v1/health` | 检查接口和经理鉴权是否正常 | 200 |
| GET `/api/v1/projects` | 查询项目列表 | 200 |
| GET `/api/v1/project/info` | 查一个项目的基本信息和关联资料 | 200 |
| GET `/api/v1/project/progress` | 查一个项目的阶段、报告、风险和进展 | 200 |
| GET `/api/v1/todos` | 汇总一个或多个项目的待办 | 200 |
| POST `/api/v1/project/minutes` | 试跑或生成沟通纪要草稿 | 试跑 200，生成 201 |
| POST `/api/v1/minutes/confirm` | 经理审核后确认沟通草稿 | 200 |
| GET `/openapi.json` | 取机器可读接口定义，也可导入仓库的 `project-api.openapi.json` | 200 |

快捷路径：`GET /api/v1/projects/{编号}/info`、`GET /api/v1/projects/{编号}/progress`、`POST /api/v1/projects/{编号}/minutes`；路径里填确切编号，不要再传 `id` 或其别名。所有接口都要带 Authorization，不需要 `X-Project`。

## 3. 统一筛选参数

GET 放 Postman 的 Params；提交纪要时也可以放 JSON 对象或 multipart 文本字段。**不同条件取交集**，别名和值不能互相冲突；同名参数不要重复，不筛就不传，不要传空字符串。详情、进度、提交与确认必须定位到一个项目：零匹配返回 404，多匹配返回 409。列表和待办空结果正常返回 200。

| 参数 | 取值与含义 |
| --- | --- |
| `id` | 模糊匹配编号、项目名称、简称或来源键，例如 `MN-2026-104`；别名 `project_id` / `project` / `project_name` |
| `code` | 模糊匹配项目编码，本版与项目编号相同；别名 `project_code`，不是信用代码 |
| `credit_code` | 模糊匹配信用代码；别名 `uscc` |
| `org` | 只匹配经营主体字段，不单独查项目简称；别名 `company` / `经营主体名称` |
| `leader` | 项目负责人，模糊匹配；别名 `项目负责人` |
| `owner` | 只匹配项目经理人字段；不会回退成项目负责人 |
| `project_manager` | 经理人或负责人模糊匹配；别名 `manager` / `项目经理人` |
| `manager_strict` | `true` 时 `project_manager` 不匹配负责人；默认 `false` |
| `status` | 模糊查进度状态、阶段、轨道或灯色，例如 `卡点未解`、`红灯`；别名 `flag` / `progress_status` / `项目进度状态`。待办自身状态用 `todo_status` |
| `stage` | `M1`–`M12` 或业务阶段名称；别名 `m`。五个阶段：申报与初筛、立项评估、方案与立项、实施与管控、验收转化 |
| `track` | `I` 或 `II` |
| `trl` | 技术成熟度，整数 1–9 |
| `verified` | `true` 或 `false`，是否人工资格复核；没有申报记录的项目不命中这两种值 |
| `pool` | `all`（默认）、`pool`（申报池）、`board`（在库看板） |
| `q` | 关键词，例如项目简称、主体、负责人、摘要或看板风险等；别名 `keyword` |
| `refresh` | 兼容旧调用，允许 `true` 或 `false`；本版每次直接读数据库 |

同编号在两池出现时，结果只返回一条，看板阶段优先，主体等信息可继承申报池。只在看板存在且没有主体字段的项目，按主体查不到。`pool` 过滤的是项目是否在该池，列表里的 `source_pool` 则表示最终采用的主要展示来源，两者不一定相同。

## 4. 查询接口：返回字段怎么看

### 检查服务和项目列表

- 健康检查：`ok` 是当前接口是否正常；`total` 是去重项目数；`workspace_revision` 是工作区版本号；`data_version` 是业务数据版本，没记录时为 `null`。
- 列表：`total` 是全库去重数，`count` 是当前筛选命中数，`pool_count` / `board_count` 按返回项目的 `source_pool` 统计，`baseline_date` 是演示台账基准日，不是请求时间；`items` 是项目数组。

| `items[]` 字段 | 业务含义 |
| --- | --- |
| `project_id` / `project_code` | 项目编号与编码，本版值相同 |
| `name` / `short_name` / `source_key` | 项目名称、简称、来源定位键 |
| `credit_code` / `org` / `sector` | 信用代码或项目材料记录的代码、经营主体、所属领域 |
| `leader` / `owner` / `project_manager` | 申报负责人、实际经理字段、展示联系人（经理优先，无则负责人） |
| `project_stage` / `business_stage` | 看板 M 节点或申报阶段名称、归属的五大阶段名称 |
| `progress_status` / `flag` | 派生进度状态、台账原始标记 |
| `warning_light` | 红、黄、绿、灰；没有看板灯色时为 `null`。卡点未解/拟中止/顺延超过 14 天为红，待协调/顺延 1–14 天为黄，缺日期且无前述标记为灰，否则绿 |
| `track` / `trl` / `verified` | 初筛轨道、成熟度、是否人工复核；不适用时可为 `null` |
| `summary` / `source_pool` | 摘要、主来源（`pool` 或 `board`） |

### 项目基本信息

请求：`GET /api/v1/project/info?id=MN-2026-104`。除统一项目字段外，返回 `workspace_revision`、`data_version`、`basic` 和 `state_subset`。

- `basic` 是业务字段，不是全量内部快照；不同项目可能缺字段。申报常见 `id/name/short/org/lead/code/sector/track/trl/verified/q/status/summary/why/plan/gear/bench/task`，依次为编号、名称、简称、经营主体、负责人、代码、领域、轨道、成熟度、复核标记、资格项、状态、摘要、关键判断、验证方案、设备、基准对照、下一步。若已进看板，`plan` 优先返回计划日期，验证方案到进度接口的 `focus.verification_plan` 看。
- 看板常见 `owner/m/flag/plan/real/forecast/risk/need/task/job/progress/metrics/gate/tech/market/tr/mr`，依次为经理、M 节点、状态、计划/实际/预计日期、风险、待协调、下一步、关键任务、进展、指标、技术门槛、技术/市场报告状态、技术/市场摘要。
- `state_subset.report_status` 的 `tech/market` 分别是两类报告状态；`review_ballots` 是已有评审票数；`available[]` 的 `name/upload_id/path` 是原件名、原件编号和下载相对路径（下载同样加 Bearer）；`feed[]` 的 `id/lane/name/created/upload/result/risk/next/decision/resolved` 是草稿编号、渠道、标题、创建时间、附件编号、候选结论、风险、下一步、确认或退回事件以及疑点处理记录。缺省字段可能省略。

### 进度与重点关注

请求：`GET /api/v1/project/progress?id=MN-2026-104`。`progress` 为进度，`focus` 为关注项；同时返回统一项目字段和修订号。

- 在库 `progress`：`stage` 节点，`stage_status` 状态；`plan_date/real_date/forecast_date` 分别是计划、实际、预计日期。`deviation_days` 以实际优先、无实际看预计，减去计划日；负数为提前，缺日期为 `null`。`warning_light` 为灯色。`key_task/weekly_progress/key_metrics/milestone_gate` 为关键任务、进展、指标、技术门槛，`tech_report_status/market_report_status` 为双报告状态，`next_action` 为下一步，`archive_events` 为归档事件。
- 申报 `progress`：`stage/status/track/trl` 为阶段、状态、轨道、成熟度；`qualification_checks` 为资格项数组（`Y` 通过、`N` 否决、`?` 待核实），`qualification_status` 为记录状态，`preliminary_verdict` 为人工复核情况，`review_ballots` 为票数；`history` 为历史，`weekly_progress` 为进展，两项 `*_report_status` 为报告状态。
- `focus`：`summary/key_concern/coordination_needed/follow_up_task` 为摘要、主要卡点、待协调、下一步；`risk_items[]` 含 `doc_index/level/text/evidence`（原件索引、级别、说明、依据）；`verification_plan/equipment_gear/benchmark` 为验证方案、设备、对照基准。`pending_draft_risks` 是未审核草稿，`unresolved_draft_risks` 是确认后未关闭的疑点。

### 待办清单

请求：`GET /api/v1/todos?todo_status=pending_follow_up&limit=20&offset=0`。不加项目条件就是全库，可组合 `id/owner/project_manager` 等筛选。

| 参数 | 含义 |
| --- | --- |
| `todo_type` | `next_action` 下一步、`coordination` 待协调、`blocker` 风险或卡点、`draft_review` 待审核草稿、`unresolved_issue` 未关闭疑点 |
| `todo_status` | `pending_follow_up` 待跟进、`pending_review` 待核对；不传返回两类 |
| `limit` / `offset` | 每页条数（默认 50，范围 1–200）和跳过条数（默认 0）；查第二页通常把 offset 加上 limit |

返回 `total`（筛选后总事项数）、`count`（本页条数）、`project_count`（筛选后有事项的项目数）、`limit/offset` 和 `items[]`。每项含：`todo_id` 汇总标识、`project_id/project_name` 项目、`type/status` 类型与状态、`title/detail` 标题与内容、`project_manager` 项目联系人、`project_warning_light` 项目灯色、`due_date`（当前为 `null`）、`draft_id` 关联草稿、`created_at` 事件创建时间、`next_action` 事件里的下一步、`source` 来源。项目联系人不是每条待办的独立责任人。已确认/退回的草稿、已处理的疑点不会继续出现在相应待办类别；台账类事项跟随台账当前值。

## 5. 提交沟通纪要：先试跑，再写入

在 Postman 新建 POST `/api/v1/project/minutes`，保留 Authorization，Body 选 **raw → JSON**，粘贴：

```json
{
  "id": "MN-2026-104",
  "name": "客户沟通纪要",
  "text": "已确认下周补交测试记录。",
  "dry_run": true
}
```

| 字段 | 规则 |
| --- | --- |
| `id` | 可换成统一筛选参数，但必须唯一定位 |
| `name` | 可选，最多 170 字符，不填用文件名或「沟通纪要」 |
| `text` | 正文，最多 100000 字符；正文与附件至少一项 |
| `dry_run` | 默认 `false`，首次必须主动填 `true` 才只校验、不入库 |
| `attachment` / `file` | 只可传一个附件，最多 25 MiB。支持 PDF、DOC/DOCX、TXT/MD 和常用录音文件 |

上传文件：Body 改选 **form-data**，添加 Text 类型的 `id`、`name`、`text`、`dry_run`，再加 `file`，类型改为 **File** 并选文件。不要手填 multipart Content-Type（Postman 会生成边界）。也可用 JSON 的 `attachment: {"name":"记录.txt","base64":"5rWL6K+V"}`，只放纯 Base64，不加 data URL 前缀。仅上传 TXT/MD 时尝试取 UTF-8 正文；仅上传 Word、PDF 或录音只保留原件，不自动提取或转写。

- `200` + `status: "dry_run"`：校验通过。`draft_id` / `upload_id` 为 `null`，没有写入。
- 把 `dry_run` 改为 `false` 后发送，`201` + `status: "draft"`：草稿已写入；记录返回的 `draft_id`。`upload_id` 为附件编号，无附件为 `null`。其他字段：`project_id/project_name` 归属，`name` 标题，`attachment` 为名称和字节数，`governance` 为处理边界。提交不改阶段、日期、评分或灯色。
- 不要在超时后立刻重复发送：先查 `/api/v1/project/info` 的 `state_subset.feed` 看草稿是否已创建；写入接口没有幂等键。

### 人工确认

建议经理在工作台「跟进与报告」核对。若经 API 确认：先查 `/api/v1/project/info`，记下最新 `workspace_revision`，核对草稿编号和原文后再 POST `/api/v1/minutes/confirm`：

```json
{
  "id": "MN-2026-104",
  "draft_id": 123,
  "approved": true,
  "who": "实际复核人",
  "result": "已核对：下周补交测试记录。",
  "risk": "仍缺检测原始文件",
  "next": "下周确认是否补齐",
  "revision": 11
}
```

`draft_id`、`revision` 必须是整数且换成实际值；`approved` 必须是 JSON 布尔值 `true`。`who/result` 必填，最多 60/2000 字符；`risk/next` 可选，最多 1000/500 字符。成功返回 `status: "confirmed"`、`project_id`、`draft_id` 和新 `workspace_revision`。这一步会更新项目跟进摘要与历史；如果修改冲突，重新读项目和草稿、核实后再确认，不要盲重试。

## 6. 命令行和程序示例

Windows PowerShell（只读；输入不会显示在屏幕上，变量仅在当前会话中使用）：

```powershell
$base = 'http://127.0.0.1:41873'
$code = Read-Host '输入本次启动的经理访问码' -AsSecureString
$token = [System.Net.NetworkCredential]::new('', $code).Password
$headers = @{ Authorization = "Bearer $token" }
Invoke-RestMethod -Uri "$base/api/v1/health" -Headers $headers
$projects = Invoke-RestMethod -Uri "$base/api/v1/projects" -Headers $headers
$projects.items | Select-Object project_id, name, progress_status
if ($projects.count -gt 0) {
  $id = [uri]::EscapeDataString($projects.items[0].project_id)
  Invoke-RestMethod -Uri "$base/api/v1/project/progress?id=$id" -Headers $headers
}
Invoke-RestMethod -Uri "$base/api/v1/todos?limit=20" -Headers $headers
Remove-Variable token, code, headers
```

Git Bash / macOS / Linux（只读、可查中文关键词）：

```bash
read -rsp '经理访问码: ' MJ_TOKEN; printf '\n'
curl -sS -G 'http://127.0.0.1:41873/api/v1/projects' \
  -H "Authorization: Bearer $MJ_TOKEN" --data-urlencode 'q=项目简称' -w '\nHTTP %{http_code}\n'
curl -sS 'http://127.0.0.1:41873/api/v1/todos?todo_status=pending_review' \
  -H "Authorization: Bearer $MJ_TOKEN" -w '\nHTTP %{http_code}\n'
unset MJ_TOKEN
```

Python 3（仅标准库，看到 `items` 即表示调用成功）：

```python
import getpass
import json
from urllib.request import Request, urlopen

base = 'http://127.0.0.1:41873'
token = getpass.getpass('经理访问码: ')
req = Request(base + '/api/v1/todos?limit=10',
              headers={'Authorization': f'Bearer {token}'})
with urlopen(req, timeout=10) as response:
    print(json.dumps(json.load(response), ensure_ascii=False, indent=2))
```

## 7. 出错先查什么

| 现象 | 怎么处理 |
| --- | --- |
| 连接被拒绝、超时 | 确认工作台进程在运行及地址正确；另一台电脑不能用 127.0.0.1；HTTPS 地址由部署方提供 |
| 400 | 看 `error` 提示；检查空参数、重复参数、JSON 格式、项目定位及表单类型；确认 `approved` 是布尔值 |
| 401 | 未提供访问码、访问码失效或抄错；使用当前经理入口，把 `#` 去掉 |
| 403 | 不是经理权限，或请求不符合服务的来源/Host 配置；不要改用匿名访问 |
| 404 | 查详情先用列表拿正确编号；调用待办接口本身找不到时检查是否已运行新版 |
| 405 / 415 | 请求方法错，或提交未使用 JSON / multipart 表单 |
| 409 | 项目匹配多个时看 `candidates`，改用准确编号；确认时若工作区已更新或该草稿已处理，先重新读取 |
| 413 | 附件或请求体过大，缩小文件后重新提交 |
| 500 | 记录时间、路径和返回的错误描述，找服务维护人；不要把访问码或原件贴进问题截图 |

验证顺序：`health → projects → info/progress/todos → minutes dry_run`。只有明确需要写入，才提交正式草稿，再由经理核对确认。
