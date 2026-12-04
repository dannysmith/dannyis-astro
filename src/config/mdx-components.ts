/**
 * MDX component remapping configuration
 *
 * These components are automatically used when rendering MDX content.
 * They provide enhanced functionality over standard HTML elements:
 * - <a> -> SmartLink: Auto-detects internal/external links, adds icons
 *
 * Markdown images aren't remapped: the satteri-markdown-images plugin turns
 * them into BasicImage at build time, and inline images are left to Astro.
 *
 * To extend, add more mappings to this object (e.g., code: CustomCode).
 * Components must accept standard HTML element props.
 */
import SmartLink from '@components/mdx/SmartLink.astro'
import MarkdownBlock from '@components/mdx/markdown-block/MarkdownBlock.astro'
import FileTree from '@components/mdx/file-tree/FileTree.astro'
import WrappedTable from '@components/mdx/WrappedTable.astro'

export const MDX_COMPONENT_REMAPPING = {
  a: SmartLink,
  table: WrappedTable,
  'markdown-preview': MarkdownBlock,
  'file-tree': FileTree,
} as const
