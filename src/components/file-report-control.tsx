"use client";
import { useState, useTransition } from "react";
import { Flag } from "lucide-react";
import { reportFile, setFileQuarantine } from "@/app/actions/files";
import { Button } from "@/components/ui";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { NavTooltip } from "@/components/nav-tooltip";

export function FileReportControl({fileId}:{fileId:number}) {
 const [open,setOpen]=useState(false),[reason,setReason]=useState("");
 const [message,setMessage]=useState<{ok:boolean;text:string}|null>(null);
 const [pending,startTransition]=useTransition();
 const submit=()=>{
  setMessage(null);
  startTransition(async()=>{
   try{
    const result=await reportFile(fileId,reason);
    if(result.ok){setReason("");}
    setMessage({ok:result.ok,text:result.message??"Report unavailable. Try again later."});
   }catch{setMessage({ok:false,text:"Report unavailable. Try again later."});}
  });
 };
 return (
  <>
   {/* A single icon button keeps every action in the row aligned; the report
       form lives in a modal so opening it never reshapes the table row. */}
   <NavTooltip label="Report file" side="top">
    <button
     type="button"
     aria-label="Report file"
     aria-haspopup="dialog"
     onClick={()=>{setOpen(true);setMessage(null);}}
     className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
     data-testid={`button-report-${fileId}`}
    >
     <Flag size={18}/>
    </button>
   </NavTooltip>
   <Dialog open={open} onOpenChange={setOpen}>
    <DialogContent
     className="sm:max-w-md border border-border bg-card backdrop-blur-xl shadow-2xl p-6"
     data-testid={`dialog-report-${fileId}`}
    >
     <DialogHeader className="gap-1 text-left">
      <DialogTitle className="text-lg font-bold text-foreground">Report this file</DialogTitle>
      <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
       Describe the safety concern in 10–500 characters. An administrator will review your report.
      </DialogDescription>
     </DialogHeader>
     <form
      className="mt-3 space-y-3"
      onSubmit={event=>{event.preventDefault();submit();}}
     >
      <label htmlFor={`file-report-${fileId}`} className="block text-xs font-semibold text-muted-foreground">
       Safety concern
      </label>
      <textarea
       id={`file-report-${fileId}`}
       value={reason}
       onChange={event=>setReason(event.target.value)}
       minLength={10}
       maxLength={500}
       required
       rows={4}
       disabled={pending}
       placeholder="What feels unsafe about this file?"
       data-testid={`input-report-reason-${fileId}`}
       className="w-full rounded-lg border border-border bg-background p-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
      />
      {message?(
       <p
        role={message.ok?"status":"alert"}
        className={`text-xs ${message.ok?"text-success-text":"text-danger-text"}`}
        data-testid="text-report-status"
       >
        {message.text}
       </p>
      ):null}
      <DialogFooter>
       <Button type="submit" size="sm" disabled={pending} data-testid={`button-report-submit-${fileId}`}>
        Submit report
       </Button>
       <DialogClose asChild>
        <Button type="button" size="sm" variant="outline">
         {message?.ok?"Done":"Cancel"}
        </Button>
       </DialogClose>
      </DialogFooter>
     </form>
    </DialogContent>
   </Dialog>
  </>
 );
}

export function FileModerationControl({fileId,quarantined}:{fileId:number;quarantined:boolean}) {
 const [message,setMessage]=useState("");const [pending,startTransition]=useTransition();
 return <div><Button variant="ghost" disabled={pending} onClick={()=>startTransition(async()=>{try{const result=await setFileQuarantine(fileId,!quarantined);setMessage(result.message??"");}catch{setMessage("Moderation unavailable.");}})}>{quarantined?"Lift quarantine":"Quarantine file"}</Button><p role="status" className="text-sm">{message}</p></div>;
}
