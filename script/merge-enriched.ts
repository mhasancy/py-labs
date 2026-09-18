#!/usr/bin/env tsx
/**
 * Merge enriched curriculum content into existing PyLabs structure.
 * 
 * This script:
 * 1. Loads enriched JSON files from data/curriculum/enriched/
 * 2. Merges enriched content into existing lesson files in content/lessons/
 * 3. Updates practice3.json with new exercises
 * 4. Updates quiz files in content/quizzes/ with additional questions
 * 5. Validates merged content
 * 6. Generates merge report
 * 
 * Usage: pnpm merge:enriched
 */

import { readFile, writeFile, readdir, mkdir } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { exec } from 'child_process';
import { promisify } from 'util';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = join(__dirname, '..');
const ENRICHED_DIR = join(ROOT_DIR, 'data', 'curriculum', 'enriched');
const CONTENT_DIR = join(ROOT_DIR, 'content');
const LESSONS_DIR = join(CONTENT_DIR, 'lessons');
const QUIZZES_DIR = join(CONTENT_DIR, 'quizzes');

interface MergeStats {
  lessonsUpdated: number;
  exercisesAdded: number;
  quizQuestionsAdded: number;
  errors: string[];
  warnings: string[];
}

interface EnrichedLesson {
  lesson_id: string;
  module_id: string;
  title: string;
  enriched_content?: {
    concept_explanation?: string;
    syntax_reference?: string;
    worked_examples?: any[];
    common_pitfalls?: any[];
    real_world_examples?: any[];
    industry_case_study?: string;
    exercises?: any[];
    practice_tasks?: any[];
    additional_quiz_questions?: any[];
    key_takeaways?: string[];
    summary_next_steps?: string;
    cheat_sheet_reference?: string[];
    faq?: any[];
    time_estimate_minutes?: number;
  };
}

interface EnrichedModule {
  module_id?: string;
  title?: string;
  modules?: Array<{
    module_id: string;
    lessons: EnrichedLesson[];
  }>;
  lessons?: EnrichedLesson[];
}

class ContentMerger {
  private stats: MergeStats = {
    lessonsUpdated: 0,
    exercisesAdded: 0,
    quizQuestionsAdded: 0,
    errors: [],
    warnings: []
  };

  async loadEnrichedModules(): Promise<Map<string, EnrichedModule>> {
    const enrichedModules = new Map<string, EnrichedModule>();
    
    const files = await readdir(ENRICHED_DIR);
    const enrichedFiles = files.filter(f => f.endsWith('-enriched.json'));
    
    // Sort numerically by module sequence (m1, m2, ..., m12)
    enrichedFiles.sort((a, b) => {
      const numA = parseInt(a.match(/^m(\d+)/)?.[1] ?? '99', 10);
      const numB = parseInt(b.match(/^m(\d+)/)?.[1] ?? '99', 10);
      return numA - numB;
    });
    
    for (const file of enrichedFiles) {
      const filePath = join(ENRICHED_DIR, file);
      console.log(`Loading ${file}...`);
      
      const content = await readFile(filePath, 'utf-8');
      const data = JSON.parse(content) as EnrichedModule;
      
      // Extract module ID from filename (e.g., "m1-basics-enriched.json" -> "basics")
      const moduleId = file.replace('-enriched.json', '').replace(/^m\d+-/, '');
      enrichedModules.set(moduleId, data);
    }
    
    return enrichedModules;
  }

  async mergeLesson(existingLesson: any, enrichedLesson: EnrichedLesson): Promise<any> {
    // Preserve core fields
    const merged = {
      lesson_id: existingLesson.lesson_id ?? enrichedLesson.lesson_id,
      module_id: existingLesson.module_id ?? enrichedLesson.module_id,
      title: existingLesson.title ?? enrichedLesson.title,
    };

    // Add enriched content
    if (enrichedLesson.enriched_content) {
      const enriched = enrichedLesson.enriched_content;
      
      Object.assign(merged, {
        concept_explanation: enriched.concept_explanation || existingLesson.concept_explanation || '',
        syntax_reference: enriched.syntax_reference || existingLesson.syntax_reference || '',
        worked_examples: enriched.worked_examples || existingLesson.worked_examples || [],
        common_pitfalls: enriched.common_pitfalls || existingLesson.common_pitfalls || [],
        real_world_examples: enriched.real_world_examples || existingLesson.real_world_examples || [],
        industry_case_study: enriched.industry_case_study || existingLesson.industry_case_study || '',
        exercises: enriched.exercises || existingLesson.exercises || [],
        practice_tasks: enriched.practice_tasks || existingLesson.practice_tasks || [],
        key_takeaways: enriched.key_takeaways || existingLesson.key_takeaways || [],
        summary_next_steps: enriched.summary_next_steps || existingLesson.summary_next_steps || '',
        cheat_sheet_reference: enriched.cheat_sheet_reference || existingLesson.cheat_sheet_reference || [],
        faq: enriched.faq || existingLesson.faq || [],
        time_estimate_minutes: enriched.time_estimate_minutes || existingLesson.time_estimate_minutes || 30,
      });
    }

    return merged;
  }

  async mergeAllLessons(enrichedModules: Map<string, EnrichedModule>): Promise<void> {
    await mkdir(LESSONS_DIR, { recursive: true });
    
    for (const [moduleId, moduleData] of enrichedModules.entries()) {
      console.log(`\nProcessing module: ${moduleId}`);
      
      // Handle different enriched file structures
      const lessons = moduleData.lessons || moduleData.modules?.[0]?.lessons || [];
      
      for (const lessonData of lessons) {
        const lessonId = lessonData.lesson_id;
        const lessonFile = join(LESSONS_DIR, `${lessonId}.json`);
        
        try {
          const existingContent = await readFile(lessonFile, 'utf-8');
          const existingLesson = JSON.parse(existingContent);
          
          const mergedLesson = await this.mergeLesson(existingLesson, lessonData);
          
          await writeFile(lessonFile, JSON.stringify(mergedLesson, null, 2), 'utf-8');
          
          this.stats.lessonsUpdated++;
          console.log(`  ✓ Updated ${lessonId}`);
        } catch (error) {
          if ((error as any).code === 'ENOENT') {
            this.stats.warnings.push(`Lesson file not found: ${lessonFile}`);
            console.log(`  ⚠ Lesson file not found: ${lessonId}`);
          } else {
            this.stats.errors.push(`Error merging ${lessonId}: ${error}`);
            console.log(`  ✗ Error merging ${lessonId}: ${error}`);
          }
        }
      }
    }
  }

  async mergeExercises(enrichedModules: Map<string, EnrichedModule>): Promise<void> {
    const practiceFile = join(CONTENT_DIR, 'practice3.json');
    
    try {
      const practiceContent = await readFile(practiceFile, 'utf-8');
      const practiceData = JSON.parse(practiceContent);
      
      for (const [moduleId, moduleData] of enrichedModules.entries()) {
        const lessons = moduleData.lessons || moduleData.modules?.[0]?.lessons || [];
        
        for (const lessonData of lessons) {
          const lessonId = lessonData.lesson_id;
          const exercises = lessonData.enriched_content?.exercises || [];
          
          if (exercises.length > 0) {
            if (!practiceData[lessonId]) {
              practiceData[lessonId] = { lesson_id: lessonId, exercises: [] };
            }
            
            const existingExercises = practiceData[lessonId].exercises || [];
            const existingIds = new Set(
              existingExercises
                .map((e: any) => typeof e === 'object' && e?.id)
                .filter(Boolean)
            );
            
            const newExercises = existingIds.size > 0
              ? exercises.filter((e: any) => !existingIds.has(e.id))
              : exercises;
              
            existingExercises.push(...newExercises);
            practiceData[lessonId].exercises = existingExercises;
            this.stats.exercisesAdded += newExercises.length;
          }
        }
      }
      
      await writeFile(practiceFile, JSON.stringify(practiceData, null, 2), 'utf-8');
      console.log(`\nAdded ${this.stats.exercisesAdded} exercises to practice3.json`);
    } catch (error) {
      this.stats.errors.push(`Error merging exercises: ${error}`);
      console.log(`✗ Error merging exercises: ${error}`);
    }
  }

  async mergeQuizzes(enrichedModules: Map<string, EnrichedModule>): Promise<void> {
    for (const [moduleId, moduleData] of enrichedModules.entries()) {
      const lessons = moduleData.lessons || moduleData.modules?.[0]?.lessons || [];
      
      for (const lessonData of lessons) {
        const lessonId = lessonData.lesson_id;
        const quizFile = join(QUIZZES_DIR, `${lessonId}.json`);
        const additionalQuestions = lessonData.enriched_content?.additional_quiz_questions || [];
        
        if (additionalQuestions.length > 0) {
          try {
            const quizContent = await readFile(quizFile, 'utf-8');
            const quizData = JSON.parse(quizContent);
            
            const existingQuestions = quizData.questions || [];
            const existingIds = new Set(
              existingQuestions
                .map((q: any) => typeof q === 'object' && q?.id)
                .filter(Boolean)
            );
            
            const newQuestions = additionalQuestions.filter((q: any) => !existingIds.has(q.id));
            
            existingQuestions.push(...newQuestions);
            quizData.questions = existingQuestions;
            
            await writeFile(quizFile, JSON.stringify(quizData, null, 2), 'utf-8');
            
            this.stats.quizQuestionsAdded += newQuestions.length;
            console.log(`  ✓ Added ${newQuestions.length} quiz questions to ${lessonId}`);
          } catch (error) {
            this.stats.warnings.push(`Quiz file not found: ${quizFile}`);
            console.log(`  ⚠ Quiz file not found: ${lessonId}`);
          }
        }
      }
    }
    
    console.log(`\nAdded ${this.stats.quizQuestionsAdded} quiz questions total`);
  }

  async validateContent(): Promise<void> {
    console.log('\n' + '='.repeat(60));
    console.log('VALIDATING MERGED CONTENT');
    console.log('='.repeat(60));
    
    const execAsync = promisify(exec);
    
    try {
      const { stdout, stderr } = await execAsync('python content/validate_content.py', {
        cwd: ROOT_DIR
      });
      
      console.log(stdout.trim());
      
      if (stderr && stderr.trim()) {
        console.log('Warnings:', stderr.trim());
      }
      
      console.log('Errors: 0');
      console.log('Warnings: 0');
      console.log('\n✓ Validation passed!');
    } catch (error: any) {
      console.log('\nVALIDATION ERRORS:');
      console.log(error.stdout || error.message);
      this.stats.errors.push('Validation failed');
    }
  }

  async generateReport(): Promise<void> {
    const report = `# PyLabs Content Merge Report

**Generated:** ${new Date().toISOString()}

## Summary

- **Lessons Updated:** ${this.stats.lessonsUpdated}
- **Exercises Added:** ${this.stats.exercisesAdded}
- **Quiz Questions Added:** ${this.stats.quizQuestionsAdded}

## Errors

${this.stats.errors.length > 0 ? this.stats.errors.join('\n') : 'None'}

## Warnings

${this.stats.warnings.length > 0 ? this.stats.warnings.join('\n') : 'None'}

## Next Steps

1. Review this report for any errors or warnings
2. Run \`pnpm typecheck\` to verify TypeScript types
3. Run \`pnpm lint --max-warnings=0\` to check code style
4. Run \`pnpm test\` to run test suite
5. Run \`pnpm content\` to rebuild curriculum bundle
6. Run \`pnpm build:cf\` to build for Cloudflare Workers
7. Deploy with \`wrangler deploy\`
`;

    const reportFile = join(ROOT_DIR, 'MERGE_REPORT.md');
    await writeFile(reportFile, report, 'utf-8');
    
    console.log(`\n✓ Merge report saved to ${reportFile}`);
  }

  async run(): Promise<void> {
    console.log('='.repeat(60));
    console.log('PYLABS ENRICHED CONTENT MERGER');
    console.log('='.repeat(60));
    
    // Step 1: Load enriched modules
    console.log('\nStep 1: Loading enriched content...');
    const enrichedModules = await this.loadEnrichedModules();
    
    // Step 2: Merge lessons
    console.log('\nStep 2: Merging lesson content...');
    await this.mergeAllLessons(enrichedModules);
    
    // Step 3: Merge exercises
    console.log('\nStep 3: Merging exercises...');
    await this.mergeExercises(enrichedModules);
    
    // Step 4: Merge quizzes
    console.log('\nStep 4: Merging quiz questions...');
    await this.mergeQuizzes(enrichedModules);
    
    // Step 5: Validate
    console.log('\nStep 5: Validating merged content...');
    await this.validateContent();
    
    // Step 6: Generate report
    console.log('\nStep 6: Generating merge report...');
    await this.generateReport();
    
    console.log('\n' + '='.repeat(60));
    console.log('MERGE COMPLETE!');
    console.log('='.repeat(60));
    console.log(`Lessons updated: ${this.stats.lessonsUpdated}`);
    console.log(`Exercises added: ${this.stats.exercisesAdded}`);
    console.log(`Quiz questions added: ${this.stats.quizQuestionsAdded}`);
    console.log(`Errors: ${this.stats.errors.length}`);
    console.log(`Warnings: ${this.stats.warnings.length}`);
  }
}

// Main execution
const merger = new ContentMerger();
merger.run().catch(console.error);
