import test from 'node:test';
import assert from 'node:assert/strict';
import {sanitizeErrorEvent} from './monitoring-event.js';
const origin='https://example.test';

test('only first-party bundle locations and standard error type leave the browser',()=>{
 const event={event_id:'test',level:'error',request:{url:origin+'/secret'},user:{email:'private'},breadcrumbs:[{message:'private'}],exception:{values:[{type:'TypeError',value:'sensitive input',stacktrace:{frames:[{filename:origin+'/assets/index-ab12.js?secret=1#private',lineno:9,colno:2,vars:{private:'private'}},{filename:'https://example.net/assets/script.js'},{filename:origin+'/users/private.js'}]}}]}};
 const sanitized=sanitizeErrorEvent(event,origin);
 assert.deepEqual(sanitized.exception.values,[{type:'TypeError',value:'Uncaught browser error',stacktrace:{frames:[{filename:origin+'/assets/index-ab12.js',lineno:9,colno:2,in_app:true}]}}]);
 assert.doesNotMatch(JSON.stringify(sanitized),/private|secret|sensitive|example\.net/);
});

test('unattributed or unrecognized errors are dropped',()=>{
 assert.equal(sanitizeErrorEvent({message:'private'},origin),null);
 assert.equal(sanitizeErrorEvent({exception:{values:[{type:'Customer-specific error'}]}},origin),null);
});
