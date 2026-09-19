#!/usr/bin/env tsx
/**
 * Convert enriched lesson content into UI blocks format.
 * 
 * This script:
 * 1. Reads enriched lesson files from content/lessons/*.json
 * 2. Groups lessons by module (basics -> m1, flow -> m2, etc.)
 * 3. Converts enriched fields into UI blocks format:
 *    - concept_explanation -> heading + text blocks
 *    - syntax_reference -> heading + syntax / code blocks
 *    - worked_examples -> heading + text + code + note blocks
 *    - common_pitfalls -> heading + code + note (warning) + fix blocks
 *    - real_world_examples -> heading + text + code blocks
 *    - industry_case_study -> note (callout) blocks
 *    - key_takeaways -> heading + text (bullet list) blocks
 *    - faq -> heading + text blocks
 *    - practice_tasks -> heading + text + code blocks
 * 4. Updates content/m1.json through m12.json
 * 5. Preserves existing quiz and exercise references
 * 6. Validates output and runs content pipeline
 * 7. Generates conversion report (CONVERSION_REPORT.md)
 * 
 * Usage: pnpm tsx script/convert-enriched-to-blocks.ts
 */

import { readFile, writeFile, readdir } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { exec } from 'child_process';
import { promisify } from 'util';
import { marked } from 'marked';
import sanitizeHtml from 'sanitize-html';

/**
 * Allowlist for lesson HTML: exactly the tags/attributes the block renderers
 * need (prose, code, tables, styled callouts, one inline SVG diagram, mailto
 * links). Everything else — scripts, event handlers, javascript:/data: URLs,
 * forms, iframes — is stripped at build time so the bundle that ships (and is
 * rendered via dangerouslySetInnerHTML) cannot carry active content, no matter
 * what lands in the enriched sources.
 */
const LESSON_HTML_CONFIG: sanitizeHtml.IOptions = {
  allowedTags: [
    'h1', 'h2', 'h3', 'h4', 'p', 'ul', 'ol', 'li', 'blockquote', 'pre', 'code',
    'strong', 'em', 'hr', 'br', 'table', 'thead', 'tbody', 'tr', 'th', 'td',
    'a', 'div', 'span', 'svg', 'g', 'rect', 'circle', 'text', 'line', 'path',
    'marker', 'defs', 'linearGradient', 'stop',
  ],
  allowedAttributes: {
    '*': ['class'],
    a: ['href', 'title'],
    svg: ['viewBox', 'width', 'height', 'xmlns'],
    rect: ['x', 'y', 'width', 'height', 'rx', 'fill', 'stroke', 'stroke-width', 'opacity', 'fill-opacity', 'stroke-opacity'],
    circle: ['cx', 'cy', 'r', 'fill', 'stroke', 'stroke-width', 'opacity', 'fill-opacity', 'stroke-opacity'],
    text: ['x', 'y', 'fill', 'font-size', 'font-weight', 'font-family', 'text-anchor', 'opacity'],
    line: ['x1', 'y1', 'x2', 'y2', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-opacity', 'opacity', 'marker-end', 'marker-start'],
    path: ['d', 'fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-opacity', 'fill-opacity', 'opacity'],
    marker: ['id', 'viewBox', 'markerWidth', 'markerHeight', 'refX', 'refY', 'orient'],
    // Authored table readability (stripping these would recenter headers).
    th: ['align'],
    td: ['align'],
    linearGradient: ['id', 'x1', 'y1', 'x2', 'y2'],
    stop: ['offset', 'stop-color', 'stop-opacity'],
    g: ['fill', 'stroke', 'transform'],
  },
  allowedSchemes: ['http', 'https', 'mailto'],
  allowVulnerableTags: false,
};

/** Single choke point: every block HTML string passes through here before it is written. */
export function sanitizeLessonHtml(html: string): string {
  if (!html) return '';
  return sanitizeHtml(html, LESSON_HTML_CONFIG);
}

const execAsync = promisify(exec);

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = join(__dirname, '..');
const LESSONS_DIR = join(ROOT_DIR, 'content', 'lessons');
const CONTENT_DIR = join(ROOT_DIR, 'content');

// Module ID mapping
const MODULE_MAP: Record<string, number> = {
  'basics': 1,
  'flow': 2,
  'data-structures': 3,
  'dictionaries-sets': 4,
  'functions': 5,
  'functional-python': 6,
  'files-data': 7,
  'next-steps': 8,
  'oop': 9,
  'protocols-advanced': 10,
  'stdlib-tools': 11,
  'projects': 12
};

export interface Block {
  type: 'heading' | 'text' | 'code' | 'note' | 'syntax' | 'table';
  text?: string;
  html?: string;
  code?: string;
  variant?: 'info' | 'warning' | 'success' | 'callout';
  tone?: string;
  runnable?: boolean;
  caption?: string;
  output?: string;
}

export interface EnrichedLesson {
  lesson_id: string;
  module_id: string;
  title: string;
  concept_explanation?: string;
  syntax_reference?: string;
  worked_examples?: any[];
  common_pitfalls?: any[];
  real_world_examples?: any[];
  industry_case_study?: string | any;
  key_takeaways?: string[];
  keyTakeaways?: string[];
  faq?: any[];
  practice_tasks?: any[];
  exercises?: any[];
  sections?: any[];
  mental_model?: string;
  what_happens_under_the_hood?: string;
  code_examples?: any[];
  syntax_reference_table?: any[];
  debugging_scenarios?: any[];
  real_world_applications?: any[];
  best_practices?: string[];
  summary?: string;
  summary_next_steps?: string;
  description?: string;
  time_estimate_minutes?: number;
  readingTime?: number;
  estimatedMinutes?: number;
  enriched_content?: any;
  [key: string]: any;
}

function escapeHtml(text: string): string {
  if (!text) return '';
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

class BlockConverter {
  private stats = {
    lessonsConverted: 0,
    blocksGenerated: 0,
    moduleCounts: {} as Record<number, { lessons: number; blocks: number }>,
    errors: [] as string[],
    warnings: [] as string[]
  };

  /**
   * Split concept_explanation into headings and text blocks.
   * Matches headings (###, ##, #) and converts the markdown underneath to HTML.
   */
  async convertMarkdownToBlocks(markdown: string, defaultHeading: string = ''): Promise<Block[]> {
    const blocks: Block[] = [];
    if (!markdown || !markdown.trim()) return blocks;

    const lines = markdown.split(/\r?\n/);
    let currentHeading = defaultHeading;
    let currentLines: string[] = [];

    const flushSection = () => {
      const content = currentLines.join('\n').trim();
      if (currentHeading) {
        blocks.push({ type: 'heading', text: currentHeading });
        currentHeading = '';
      }
      if (content) {
        const html = marked.parse(content) as string;
        blocks.push({ type: 'text', html });
      }
      currentLines = [];
    };

    for (const line of lines) {
      const headingMatch = line.match(/^#{1,4}\s+(.+)$/);
      if (headingMatch) {
        flushSection();
        currentHeading = headingMatch[1].trim();
      } else {
        currentLines.push(line);
      }
    }

    flushSection();
    return blocks;
  }

  async convertSyntaxToBlocks(syntax: string): Promise<Block[]> {
    const blocks: Block[] = [
      { type: 'heading', text: 'Syntax Reference' }
    ];
    if (!syntax || !syntax.trim()) return blocks;

    // Extract code blocks from markdown or clean backticks
    const codeMatch = syntax.match(/```(?:python)?\r?\n([\s\S]*?)\r?\n```/);
    if (codeMatch) {
      blocks.push({ type: 'syntax', code: codeMatch[1].trim() });
    } else {
      const cleaned = syntax.replace(/^```[a-z]*\r?\n?/i, '').replace(/\r?\n?```$/i, '').trim();
      blocks.push({ type: 'syntax', code: cleaned });
    }

    return blocks;
  }

  async convertWorkedExamplesToBlocks(examples: any[]): Promise<Block[]> {
    const blocks: Block[] = [];

    for (const example of examples) {
      blocks.push({ type: 'heading', text: example.title || 'Worked Example' });

      if (example.problem) {
        blocks.push({
          type: 'text',
          html: `<p><strong>Problem:</strong> ${example.problem}</p>`
        });
      }

      if (example.solution) {
        blocks.push({
          type: 'code',
          code: example.solution,
          runnable: true,
          caption: example.title
        });
      }

      if (example.output) {
        blocks.push({
          type: 'note',
          text: `Output:\n${example.output}`,
          html: `<p><strong>Output:</strong><br>${escapeHtml(example.output)}</p>`,
          variant: 'success',
          tone: 'good'
        });
      }

      if (example.explanation) {
        const html = marked.parse(example.explanation) as string;
        blocks.push({ type: 'text', html });
      }
    }

    return blocks;
  }

  async convertPitfallsToBlocks(pitfalls: any[]): Promise<Block[]> {
    const blocks: Block[] = [];

    for (const pitfall of pitfalls) {
      const title = pitfall.pitfall || pitfall.name || pitfall.title || 'Pitfall';
      blocks.push({
        type: 'heading',
        text: title.match(/^[🟢🟡🔴]/) ? title : `⚠ Common Pitfall: ${title}`
      });

      const badCode = pitfall.buggy_code || pitfall.bad_code;
      if (badCode) {
        blocks.push({
          type: 'code',
          code: badCode,
          runnable: false,
          caption: `❌ Problematic Code: ${title}`
        });
      }

      const errorText = pitfall.error || pitfall.error_behavior || pitfall.why_it_happens;
      if (errorText) {
        blocks.push({
          type: 'note',
          text: `Error: ${errorText}`,
          html: `<p><strong>Error:</strong> ${escapeHtml(errorText)}</p>`,
          variant: 'warning',
          tone: 'warn'
        });
      }

      const fixCode = pitfall.fix || pitfall.how_to_fix || pitfall.good_code;
      if (fixCode) {
        blocks.push({ type: 'text', html: '<p><strong>Fix:</strong></p>' });
        blocks.push({
          type: 'code',
          code: fixCode,
          runnable: true,
          caption: `✅ Fix: ${title}`
        });
      }
    }

    return blocks;
  }

  async convertRealWorldExamplesToBlocks(examples: any[]): Promise<Block[]> {
    const blocks: Block[] = [];

    for (const example of examples) {
      const title = example.company || example.title || example.domain || 'Real-World Example';
      blocks.push({
        type: 'heading',
        text: title.match(/^[🟢🟡🔴]/) ? title : `🌍 Real-World Example: ${title}`
      });

      const useCase = example.use_case || example.scenario;
      if (useCase) {
        blocks.push({
          type: 'text',
          html: `<p><strong>Use Case:</strong> ${useCase}</p>`
        });
      }

      if (example.code) {
        blocks.push({
          type: 'code',
          code: example.code,
          runnable: true,
          caption: title
        });
      }

      const explanation = example.explanation || example.industry_context;
      if (explanation) {
        const html = marked.parse(explanation) as string;
        blocks.push({ type: 'text', html });
      }
    }

    return blocks;
  }

  async convertCaseStudyToBlocks(caseStudy: any): Promise<Block[]> {
    if (!caseStudy) return [];
    if (typeof caseStudy === 'string' && caseStudy.trim()) {
      const html = marked.parse(caseStudy) as string;
      return [{ type: 'note', text: caseStudy, html, variant: 'callout' }];
    }
    if (typeof caseStudy === 'object') {
      const text = `## Industry Case Study: ${caseStudy.company || 'Architecture'}\n\n${caseStudy.how_they_use_it || ''}`;
      const html = marked.parse(text) as string;
      const blocks: Block[] = [{ type: 'note', text, html, variant: 'callout' }];
      if (caseStudy.code_pattern) {
        blocks.push({
          type: 'code',
          code: caseStudy.code_pattern,
          runnable: true,
          caption: `${caseStudy.company || 'Enterprise'} Pattern`
        });
      }
      return blocks;
    }
    return [];
  }

  async convertTakeawaysToBlocks(takeaways: string[]): Promise<Block[]> {
    const blocks: Block[] = [
      { type: 'heading', text: 'Key Takeaways' }
    ];

    const listHtml = `<ul>${takeaways.map(t => `<li>${t}</li>`).join('')}</ul>`;
    blocks.push({ type: 'text', html: listHtml });

    return blocks;
  }

  async convertFaqToBlocks(faq: any[]): Promise<Block[]> {
    const blocks: Block[] = [
      { type: 'heading', text: 'Frequently Asked Questions' }
    ];

    for (const item of faq) {
      const q = item.question || item.q || '';
      const a = item.answer || item.a || '';
      if (q) {
        const html = `<p><strong>Q:</strong> ${q}<br><strong>A:</strong> ${a}</p>`;
        blocks.push({ type: 'text', html });
      }
    }

    return blocks;
  }

  async convertPracticeTasksToBlocks(tasks: any[]): Promise<Block[]> {
    const blocks: Block[] = [
      { type: 'heading', text: 'Practice Tasks' }
    ];

    for (const task of tasks) {
      if (task.title) {
        blocks.push({ type: 'heading', text: task.title });
      }

      const desc = task.description || task.prompt;
      if (desc) {
        const html = marked.parse(desc) as string;
        blocks.push({ type: 'text', html });
      }

      const code = task.starter_code || task.starter || task.solution;
      if (code) {
        blocks.push({ type: 'code', code });
      }

      if (task.requirements && Array.isArray(task.requirements)) {
        const listHtml = `<p><strong>Requirements:</strong></p><ul>${task.requirements.map((r: string) => `<li>${r}</li>`).join('')}</ul>`;
        blocks.push({ type: 'text', html: listHtml });
      }
    }

    return blocks;
  }

  /**
   * Converts structured sections (found in modules 6..11) into blocks.
   */
  async convertSectionsToBlocks(sections: any[]): Promise<Block[]> {
    const blocks: Block[] = [];

    for (const sec of sections) {
      if (sec.title) {
        blocks.push({ type: 'heading', text: sec.title });
      }

      if (sec.content) {
        const html = sec.content.includes('<p>') ? sec.content : (marked.parse(sec.content) as string);
        blocks.push({ type: 'text', html });
      }

      if (sec.codeExamples && Array.isArray(sec.codeExamples)) {
        for (const ce of sec.codeExamples) {
          if (ce.explanation) {
            blocks.push({
              type: 'text',
              html: `<p><strong>${escapeHtml(ce.title || 'Example')}:</strong> ${ce.explanation}</p>`
            });
          }
          if (ce.code) {
            blocks.push({
              type: 'code',
              code: ce.code,
              runnable: true,
              caption: ce.title || 'Example Code',
              output: ce.output
            });
          }
        }
      }
    }

    return blocks;
  }

  /**
   * Converts mental model, under-the-hood, and code examples (found in modules 4..6).
   */
  async convertMentalModelAndInternals(lesson: any): Promise<Block[]> {
    const blocks: Block[] = [];

    if (lesson.mental_model) {
      blocks.push({ type: 'heading', text: 'Mental Model' });
      blocks.push({ type: 'text', html: marked.parse(lesson.mental_model) as string });
    }

    if (lesson.what_happens_under_the_hood) {
      blocks.push({ type: 'heading', text: 'Under the Hood (CPython Internals)' });
      blocks.push({ type: 'text', html: marked.parse(lesson.what_happens_under_the_hood) as string });
    }

    if (lesson.code_examples && Array.isArray(lesson.code_examples)) {
      blocks.push({ type: 'heading', text: 'Code Examples' });
      for (const ex of lesson.code_examples) {
        if (ex.description) {
          blocks.push({
            type: 'text',
            html: `<p><strong>${escapeHtml(ex.title)}:</strong> ${ex.description}</p>`
          });
        }
        if (ex.code) {
          blocks.push({
            type: 'code',
            code: ex.code,
            runnable: true,
            caption: ex.title,
            output: ex.output
          });
        }
      }
    }

    if (lesson.best_practices && Array.isArray(lesson.best_practices)) {
      blocks.push({ type: 'heading', text: 'Best Practices' });
      const listHtml = `<ul>${lesson.best_practices.map((b: string) => `<li>${b}</li>`).join('')}</ul>`;
      blocks.push({ type: 'text', html: listHtml });
    }

    return blocks;
  }

  async convertLesson(enrichedLesson: EnrichedLesson): Promise<{ id: string; title: string; minutes?: number; keyPoints?: string[]; blocks: Block[] }> {
    const blocks: Block[] = [];
    const enriched = {
      ...(enrichedLesson.enriched_content || {}),
      ...enrichedLesson
    };

    // 1. Concept Explanation (Markdown -> Heading + Text blocks)
    const hasLadder = enriched.concept_explanation && enriched.concept_explanation.includes('🟢 Foundation');
    if (enriched.concept_explanation && enriched.concept_explanation.length > 200) {
      const conceptBlocks = await this.convertMarkdownToBlocks(enriched.concept_explanation);
      blocks.push(...conceptBlocks);
    }

    // 2. Mental Model & Under the Hood (if present and not already unified in ladder)
    if (!hasLadder && (enriched.mental_model || enriched.what_happens_under_the_hood || enriched.code_examples)) {
      const internalBlocks = await this.convertMentalModelAndInternals(enriched);
      blocks.push(...internalBlocks);
    }

    // 3. Sections (if present and not already unified in ladder)
    if (!hasLadder && enriched.sections && Array.isArray(enriched.sections) && enriched.sections.length > 0) {
      const sectionBlocks = await this.convertSectionsToBlocks(enriched.sections);
      blocks.push(...sectionBlocks);
    }

    // 4. Syntax Reference
    if (enriched.syntax_reference) {
      const syntaxBlocks = await this.convertSyntaxToBlocks(enriched.syntax_reference);
      blocks.push(...syntaxBlocks);
    }

    // 5. Worked Examples
    if (enriched.worked_examples && enriched.worked_examples.length > 0) {
      const exampleBlocks = await this.convertWorkedExamplesToBlocks(enriched.worked_examples);
      blocks.push(...exampleBlocks);
    }

    // 6. Common Pitfalls
    if (enriched.common_pitfalls && enriched.common_pitfalls.length > 0) {
      const pitfallBlocks = await this.convertPitfallsToBlocks(enriched.common_pitfalls);
      blocks.push(...pitfallBlocks);
    }

    // 7. Real-World Examples
    if (enriched.real_world_examples && enriched.real_world_examples.length > 0) {
      const realWorldBlocks = await this.convertRealWorldExamplesToBlocks(enriched.real_world_examples);
      blocks.push(...realWorldBlocks);
    }

    // 8. Industry Case Study
    if (enriched.industry_case_study) {
      const caseStudyBlocks = await this.convertCaseStudyToBlocks(enriched.industry_case_study);
      blocks.push(...caseStudyBlocks);
    }

    // 9. Key Takeaways
    const takeaways = enriched.key_takeaways || enriched.keyTakeaways;
    if (takeaways && takeaways.length > 0) {
      const takeawayBlocks = await this.convertTakeawaysToBlocks(takeaways);
      blocks.push(...takeawayBlocks);
    }

    // 10. FAQ
    if (enriched.faq && enriched.faq.length > 0) {
      const faqBlocks = await this.convertFaqToBlocks(enriched.faq);
      blocks.push(...faqBlocks);
    }

    // 11. Practice Tasks
    if (enriched.practice_tasks && enriched.practice_tasks.length > 0) {
      const taskBlocks = await this.convertPracticeTasksToBlocks(enriched.practice_tasks);
      blocks.push(...taskBlocks);
    }

    // Fallback: If minimal blocks generated, add description/summary
    if (blocks.length === 0 && (enriched.description || enriched.summary || enriched.concept_explanation)) {
      const text = enriched.description || enriched.summary || enriched.concept_explanation;
      blocks.push({
        type: 'text',
        html: `<p>${escapeHtml(text)}</p>`
      });
    }

    this.stats.blocksGenerated += blocks.length;

    const minutes = enriched.time_estimate_minutes || enriched.readingTime || enriched.estimatedMinutes;

    return {
      id: enrichedLesson.lesson_id || (enrichedLesson as any).id,
      title: enrichedLesson.title,
      minutes,
      keyPoints: takeaways,
      blocks
    };
  }

  async run(): Promise<void> {
    console.log('='.repeat(60));
    console.log('ENRICHED CONTENT TO BLOCKS CONVERTER');
    console.log('='.repeat(60));

    // Step 1: Load all enriched lessons from content/lessons/*.json
    console.log('\nStep 1: Loading enriched lessons from content/lessons/*.json...');
    const lessonFiles = await readdir(LESSONS_DIR);
    const lessons: EnrichedLesson[] = [];

    for (const file of lessonFiles.filter(f => f.endsWith('.json'))) {
      const filePath = join(LESSONS_DIR, file);
      const content = await readFile(filePath, 'utf-8');
      const parsed = JSON.parse(content);
      lessons.push(parsed);
    }

    console.log(`Loaded ${lessons.length} lessons`);

    // Step 2: Group lessons by module
    console.log('\nStep 2: Grouping lessons by module...');
    const modulesMap = new Map<number, EnrichedLesson[]>();

    for (const lesson of lessons) {
      const moduleId = lesson.module_id || (lesson as any).moduleId;
      const moduleNum = MODULE_MAP[moduleId];
      if (moduleNum) {
        if (!modulesMap.has(moduleNum)) {
          modulesMap.set(moduleNum, []);
        }
        modulesMap.get(moduleNum)!.push(lesson);
      } else {
        this.stats.warnings.push(`Unknown module_id: ${moduleId} for lesson: ${lesson.lesson_id || (lesson as any).id}`);
      }
    }

    // Sort modules by sequence 1..12
    const sortedModuleNums = Array.from(modulesMap.keys()).sort((a, b) => a - b);

    // Step 3: Convert and update each module file m1.json ... m12.json
    console.log('\nStep 3: Converting lessons to blocks...');

    for (const moduleNum of sortedModuleNums) {
      const moduleLessons = modulesMap.get(moduleNum)!;
      console.log(`\nProcessing Module ${moduleNum} (${moduleLessons.length} lessons)...`);

      const moduleFile = join(CONTENT_DIR, `m${moduleNum}.json`);
      let moduleData: any;

      try {
        const content = await readFile(moduleFile, 'utf-8');
        moduleData = JSON.parse(content);
      } catch (error) {
        this.stats.errors.push(`Failed to read ${moduleFile}: ${error}`);
        continue;
      }

      let moduleBlocks = 0;

      // Convert each lesson in the module
      for (const enrichedLesson of moduleLessons) {
        const lessonId = enrichedLesson.lesson_id || (enrichedLesson as any).id;
        console.log(`  Converting ${lessonId}...`);

        const convertedLesson = await this.convertLesson(enrichedLesson);

        // Find and update the lesson in module data
        const lessonIndex = moduleData.lessons.findIndex(
          (l: any) => l.id === lessonId
        );

        if (lessonIndex >= 0) {
          // Preserve quiz references, exercise and other existing fields
          const existingLesson = moduleData.lessons[lessonIndex];
          moduleData.lessons[lessonIndex] = {
            ...existingLesson,
            title: convertedLesson.title || existingLesson.title,
            blocks: convertedLesson.blocks.map((block: Block) =>
              typeof block.html === 'string' ? { ...block, html: sanitizeLessonHtml(block.html) } : block,
            ),
            minutes: convertedLesson.minutes || existingLesson.minutes,
            keyPoints: convertedLesson.keyPoints || existingLesson.keyPoints
          };
          this.stats.lessonsConverted++;
          moduleBlocks += convertedLesson.blocks.length;
        } else {
          this.stats.warnings.push(`Lesson ${lessonId} not found in m${moduleNum}.json`);
        }
      }

      this.stats.moduleCounts[moduleNum] = {
        lessons: moduleLessons.length,
        blocks: moduleBlocks
      };

      // Write updated module file
      await writeFile(moduleFile, JSON.stringify(moduleData, null, 2) + '\n', 'utf-8');
      console.log(`  ✓ Updated m${moduleNum}.json (${moduleBlocks} blocks)`);
    }

    // Step 4: Validate the output
    console.log('\nStep 4: Validating output...');
    let schemaErrors = 0;
    for (const moduleNum of sortedModuleNums) {
      const moduleFile = join(CONTENT_DIR, `m${moduleNum}.json`);
      const raw = await readFile(moduleFile, 'utf-8');
      const doc = JSON.parse(raw);
      for (const lesson of doc.lessons) {
        if (!Array.isArray(lesson.blocks) || lesson.blocks.length === 0) {
          this.stats.errors.push(`Lesson ${lesson.id} in m${moduleNum}.json has no blocks`);
          schemaErrors++;
        }
        for (const [idx, block] of lesson.blocks.entries()) {
          if (!block || typeof block !== 'object') {
            this.stats.errors.push(`Lesson ${lesson.id} block #${idx} is invalid`);
            schemaErrors++;
            continue;
          }
          if (!['heading', 'text', 'code', 'note', 'syntax', 'table'].includes(block.type)) {
            this.stats.errors.push(`Lesson ${lesson.id} block #${idx} unknown type: ${block.type}`);
            schemaErrors++;
          }
        }
      }
    }

    if (schemaErrors === 0) {
      console.log('  ✓ All blocks validated successfully (0 schema errors)');
    } else {
      console.error(`  ❌ Schema validation failed with ${schemaErrors} errors`);
    }

    // Step 5: Rebuild curriculum bundle with script/content.mjs
    console.log('\nStep 5: Rebuilding curriculum bundle (node script/content.mjs)...');
    try {
      const { stdout } = await execAsync('node script/content.mjs', { cwd: ROOT_DIR });
      if (stdout.trim()) console.log('  ' + stdout.trim());
      console.log('  ✓ Curriculum bundle verified (src/content/bundle.json)');
    } catch (err: any) {
      this.stats.errors.push(`Bundle build failed: ${err.message}`);
      console.error('  ❌ Content bundler failed:', err.message);
    }

    // Step 6: Generate conversion report
    console.log('\nStep 6: Generating conversion report...');

    const moduleTableRows = Object.entries(this.stats.moduleCounts)
      .map(([mod, stats]) => `| Module ${mod} | ${stats.lessons} | ${stats.blocks} |`)
      .join('\n');

    const report = `# Block Conversion Report

**Generated:** ${new Date().toISOString()}

## Summary

- **Lessons Converted:** ${this.stats.lessonsConverted}
- **Blocks Generated:** ${this.stats.blocksGenerated}

## Module Breakdown

| Module | Lessons | Blocks Generated |
| :--- | :--- | :--- |
${moduleTableRows}

## Errors

${this.stats.errors.length > 0 ? this.stats.errors.map(e => `- ${e}`).join('\n') : 'None'}

## Warnings

${this.stats.warnings.length > 0 ? this.stats.warnings.map(w => `- ${w}`).join('\n') : 'None'}

## Next Steps

1. Run \`pnpm content\` to rebuild curriculum bundle
2. Run \`pnpm build:cf\` to build for Cloudflare
3. Deploy with \`wrangler deploy\`
4. Test lessons in browser
`;

    const reportFile = join(ROOT_DIR, 'CONVERSION_REPORT.md');
    await writeFile(reportFile, report, 'utf-8');

    console.log(`✓ Conversion report saved to ${reportFile}`);

    // Final summary
    console.log('\n' + '='.repeat(60));
    console.log('CONVERSION COMPLETE!');
    console.log('='.repeat(60));
    console.log(`Lessons converted: ${this.stats.lessonsConverted}`);
    console.log(`Blocks generated: ${this.stats.blocksGenerated}`);
    console.log(`Errors: ${this.stats.errors.length}`);
    console.log(`Warnings: ${this.stats.warnings.length}`);
  }
}

// Main execution only when run directly (importing this module for
// sanitizeLessonHtml must not regenerate content as a side effect).
import { pathToFileURL } from 'url';
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const converter = new BlockConverter();
  converter.run().catch((err) => {
    console.error('\nFatal error running converter:', err);
    process.exit(1);
  });
}
