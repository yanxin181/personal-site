旅途记录的内容放在此目录。每篇文章新建一个英文文件名的 .md 文件，例如 first-note.md。

文件开头使用以下元信息，tags 使用 JSON 数组（双引号），正文支持 Markdown：

---
title: "文章标题"
type: "技术博客"
summary: "一两句话介绍这篇内容。"
tags: ["AI Agent", "学习"]
date: "2026-12-08"
cover: "/images/example.jpg"
coverNote: "图片说明"
---

## 小标题

在这里写正文。可以使用列表、链接、图片、引用和代码块。

type 可填：作品、技术博客、随想。date、cover、coverNote 可省略。
图片放在 web/public/images/ 下，cover 写成 /images/文件名。
文件名会成为文章网址的一部分。保存后重新构建并更新网站即可发布。
