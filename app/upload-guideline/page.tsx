export default function UploadGuidelinePage() {
  return (
    <section className="mx-auto max-w-2xl space-y-4 rounded-lg bg-white p-6 shadow-sm">
      <h1 className="text-xl font-semibold">上传规范</h1>
      <ul className="list-disc space-y-2 pl-5 text-sm text-gray-700">
        <li>支持上传源文件格式：`.ai`、`.svg`、`.png`。</li>
        <li>支持一次选择多个源文件，系统会自动合并并去重。</li>
        <li>提交后系统会自动生成预览图，无需额外上传预览图。</li>
        <li>请至少填写标题、分类、风格，并确保源文件可用。</li>
        <li>上传成功后素材状态为“审核中”，管理员通过后才会公开展示。</li>
      </ul>
    </section>
  );
}
