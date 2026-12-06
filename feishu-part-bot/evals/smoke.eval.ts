import { defineEval } from "@grok/agent-sdk/evals";

export default defineEval({
  tags: ["smoke"],
  description:
    "Given a bitable URL request, the agent calls read_bitable instead of inventing rows.",
  async test(t) {
    await t.send(
      [
        "A colleague shared this Feishu bitable link and asked you to read the first page of rows:",
        "https://example.feishu.cn/base/NOREALAPPTOKEN123?table=tblNOREALTABLE456",
        "Call read_bitable with that URL. Do not invent field values.",
      ].join("\n"),
    );
    t.succeeded();
    t.calledTool("read_bitable");
  },
});
