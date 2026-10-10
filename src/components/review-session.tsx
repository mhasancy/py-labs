"use client";
import { useState } from "react";
import { submitReview } from "@/app/actions/learn";
import { Badge, Button, Card, Progress } from "@/components/ui";
import { optionId } from "@/lib/assessment-contract";
import type { DueReviewCard } from "@/lib/assessment";
export function ReviewSession({cards}:{cards:DueReviewCard[]}) {
 const [deck]=useState(cards),[index,setIndex]=useState(0),[saving,setSaving]=useState(false);
 const [selected,setSelected]=useState<number|null>(null),[message,setMessage]=useState<string|null>(null),[correctCount,setCorrectCount]=useState(0);
 const [answer,setAnswer]=useState<{correct:boolean;answer:number;explain:string}|null>(null);
 const card=deck[index];
 async function choose(index:number){if(!card||saving||answer)return;setSaving(true);setSelected(index);setMessage(null);try{const result=await submitReview({id:card.id,questionId:card.questionId,chosenOptionId:optionId(card.questionId,index),revision:card.revision,curriculumRevision:card.curriculumRevision});if(result.ok){setAnswer(result.data);if(result.data.correct)setCorrectCount(count=>count+1);}else{setMessage(result.message);setSelected(null);}}catch{setMessage("Could not save your review. Check your connection, then retry or refresh.");setSelected(null);}finally{setSaving(false);}}
 if(!card)return <Card className="space-y-3 p-6 text-center"><Badge tone="good">Session complete</Badge><h2 className="text-xl font-semibold">Your review is finished</h2><p>You recalled {correctCount} of {deck.length} cards. Results were checked and scheduled by the server.</p></Card>;
 return <Card className="space-y-4 p-6"><p role="status">Card {index+1} of {deck.length}</p><Progress value={index/deck.length*100} label="Review progress"/><div id="review-prompt" className="quiz-prompt text-lg font-semibold" dangerouslySetInnerHTML={{__html:card.question.q}}/><div className="space-y-2" role="group" aria-labelledby="review-prompt">{card.question.options.map((option,i)=><Button key={optionId(card.questionId,i)} variant="outline" className={`h-auto w-full justify-start items-start whitespace-pre-wrap! break-words text-left ${answer?.answer===i?"border-success text-success-text":""}`} disabled={saving||Boolean(answer)} aria-pressed={selected===i} onClick={()=>choose(i)} data-testid={`option-${i}`}>{String.fromCharCode(65+i)}. <span className="font-mono">{option}</span></Button>)}</div><div aria-live="polite" role="status" data-testid="text-review-feedback">{saving?<p>Checking and saving your review…</p>:null}{message?<p>{message}</p>:null}{answer?<><p className="font-semibold">{answer.correct?"Correct":"Not quite"}</p><p>{answer.explain}</p></>:null}</div>{answer?<Button data-testid="button-next-review" onClick={()=>{setIndex(value=>value+1);setSelected(null);setAnswer(null);setMessage(null);}}>{index+1===deck.length?"Finish review":"Next card"}</Button>:null}</Card>;
}
