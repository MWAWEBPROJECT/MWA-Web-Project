import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanFields,cleanIntroduction,cleanIntroductionRuns,templateFields,FORM_TEMPLATES,makeField,validateAnswers,moveField} from './registration-model.mjs';
test('form introductions preserve plain-text forms and accept only bounded bold runs',()=>{
 assert.deepEqual(cleanIntroduction('  Existing introduction  '),{description:'Existing introduction',descriptionRuns:[{text:'Existing introduction',bold:false}]});
 assert.deepEqual(cleanIntroduction('Welcome to MWA',[{text:'Welcome to ',bold:false},{text:'MWA',bold:true}]),{description:'Welcome to MWA',descriptionRuns:[{text:'Welcome to ',bold:false},{text:'MWA',bold:true}]});
 assert.deepEqual(cleanIntroductionRuns([{text:' ',bold:false},{text:'Bold',bold:true},{text:' ',bold:false}]),[{text:'Bold',bold:true}]);
 assert.throws(()=>cleanIntroduction('Different text',[{text:'Bold',bold:true}]));
 assert.throws(()=>cleanIntroduction('x'.repeat(2001)));
 assert.throws(()=>cleanIntroductionRuns([{text:'x'.repeat(2001),bold:false}]));
 assert.throws(()=>cleanIntroductionRuns([{text:'<img src=x onerror=alert(1)>',bold:'yes'}]));
 assert.throws(()=>cleanIntroductionRuns([{text:'x',bold:false,html:'<script>'}]));
});
test('builder preserves Community Connect field types, validates choices and keeps consent last',()=>{
 const consent={...makeField('consent','agreement'),terms:'Please agree to these terms.'};
 const choice={...makeField('checkboxes','choices'),required:true};
 const fields=cleanFields([consent,...templateFields(FORM_TEMPLATES[0]),choice]);
 assert.equal(fields.at(-1).id,'agreement');
 for(const patch of [{options:['One','One']},{options:['']},{options:new Array(21).fill('One')}]){
  assert.throws(()=>cleanFields([{...choice,...patch}]));
 }
 for(const input of [[],new Array(31).fill(choice),[{...choice,id:'__proto__'}],[{...choice,id:123}],[choice,choice],[{...consent,required:false}],[{...consent,terms:''}]]){
  assert.throws(()=>cleanFields(input));
 }
 assert.deepEqual(moveField(fields,fields.length-2,1),fields);
 assert.equal(moveField(fields,0,1)[1].id,fields[0].id);
});
test('answers enforce required fields, actual value types, choice allowlists and consent',()=>{
 const fields=cleanFields([
  ...templateFields(FORM_TEMPLATES[0]),
  {...makeField('number','age'),required:true},
  {...makeField('date','date'),required:true},
  {...makeField('checkboxes','choices'),required:true},
  {...makeField('consent','agreement'),terms:'Terms'},
 ]);
 const answers={name:'Visitor',email:'visitor@example.com',phone:'0412345678',age:'0',date:'2027-02-28',choices:['Option 1'],agreement:true};
 assert.deepEqual(validateAnswers(fields,answers),{});
 for(const patch of [{email:'invalid'},{email:{}},{phone:'a'},{age:'Infinity'},{date:'2027-02-30'},{choices:['other']},{choices:['Option 1','Option 1']},{agreement:'true'},{name:' '},{name:'x'.repeat(2001)},{unknown:'answer'}]){
  assert.ok(Object.keys(validateAnswers(fields,{...answers,...patch})).length,JSON.stringify(patch));
 }
 assert.ok(validateAnswers(fields,[]).form);
});
test('shared Form Builder accepts only bounded PDF document answers',()=>{
 const fields=cleanFields([{...makeField('document','statement'),label:'Statement',required:true}]);
 assert.deepEqual(validateAnswers(fields,{statement:{name:'statement.pdf',type:'application/pdf',data:'JVBERi0='}}),{});
 assert.match(validateAnswers(fields,{statement:{name:'statement.pdf',type:'image/png',data:'JVBERi0='}}).statement,/PDF/);
 assert.throws(()=>cleanFields([makeField('document','one'),makeField('document','two'),makeField('document','three')]));
});

test('conditional questions require an earlier choice and reject hidden submitted answers',()=>{
 const fields=cleanFields([
  {...makeField('radio','minor'),label:'Under 18?',options:['Yes','No'],required:true},
  {...makeField('text','guardian'),label:'Guardian name',required:true,showWhen:{fieldId:'minor',equals:'Yes'}},
 ]);
 assert.deepEqual(validateAnswers(fields,{minor:'No'}),{});
 assert.deepEqual(validateAnswers(fields,{minor:'Yes',guardian:'Parent'}),{});
 assert.equal(validateAnswers(fields,{minor:'Yes'}).guardian,'This answer is required.');
 assert.match(validateAnswers(fields,{minor:'No',guardian:'Parent'}).guardian,/hidden/);
 assert.throws(()=>cleanFields([{...fields[1]},fields[0]]),/earlier/);
 assert.throws(()=>cleanFields([{...fields[0]},{...fields[1],showWhen:{fieldId:'minor',equals:'Maybe'}}]),/match a choice/);
});
