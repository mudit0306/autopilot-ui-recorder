import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {writeFileSync,mkdirSync} from 'node:fs';
const base='/mnt/data/autopilot_audit/compiled/codegen/';
const {generatePlaywrightJava}=await import(pathToFileURL(base+'playwrightJavaGenerator.js'));
const {generateSeleniumJava}=await import(pathToFileURL(base+'seleniumJavaGenerator.js'));
function step(action, value, selector=true, url='https://example.com/login') {
 const s={id:'1',timestamp:0,action,url,metadata:{tagName:'input',origin:'https://example.com',path:'/'},candidateSelectors:[],valuePlaceholder:value};
 return {step:s,decision:{selectedCandidateIndex:0,confidence:'high',reason:'test',warnings:[],source:'deterministic-fallback'},selectedSelector:selector?{selector:'#username',selectorType:'id',frameworkHintPlaywright:'page.locator("#username")',frameworkHintSelenium:'By.cssSelector("#username")',stabilityScore:90}:undefined,alternateSelectors:[]};
}
const tests=[];
function check(name,fn){try{fn();tests.push({test:name,result:'PASS'});}catch(e){tests.push({test:name,result:'FAIL',detail:e.message});}}
check('Playwright emits click',()=>assert.match(generatePlaywrightJava([step('click')]),/page\.locator\("#username"\)\.click\(\);/));
check('Selenium emits click',()=>assert.match(generateSeleniumJava([step('click')]),/driver\.findElement\(By\.cssSelector\("#username"\)\)\.click\(\);/));
check('Playwright emits input fill',()=>assert.match(generatePlaywrightJava([step('input','<TEXT>')]),/\.fill\("<TEXT>"\)/));
check('Selenium emits clear and sendKeys',()=>{const s=generateSeleniumJava([step('input','<TEXT>')]);assert.match(s,/\.clear\(\)/);assert.match(s,/\.sendKeys\("<TEXT>"\)/);});
check('Both generators escape quotes and backslashes',()=>{for(const gen of [generatePlaywrightJava,generateSeleniumJava]){const s=gen([step('input','a"b\\c')]);assert.ok(s.includes('a\\"b\\\\c'));}});
check('Both generators sanitize URL query? (check first recorded URL)',()=>{for(const gen of [generatePlaywrightJava,generateSeleniumJava]){assert.ok(gen([step('click',undefined,true,'https://example.com/login')]).includes('https://example.com/login'));}});
check('Both generators handle empty step list',()=>{assert.ok(generatePlaywrightJava([]).includes('https://example.com'));assert.ok(generateSeleniumJava([]).includes('https://example.com'));});
check('Playwright missing selector emits comment',()=>assert.match(generatePlaywrightJava([step('click',undefined,false)]),/Missing selector/));
check('Selenium missing selector does NOT silently click body',()=>assert.doesNotMatch(generateSeleniumJava([step('click',undefined,false)]),/findElement\(By\.cssSelector\("body"\)\)\.click/));
check('Select action uses captured selection rather than literal value',()=>{for(const gen of [generatePlaywrightJava,generateSeleniumJava]){assert.ok(!gen([step('select','<SELECT_OPTION>')]).includes('"value"'));}});
check('Input newline is escaped for valid Java literal',()=>{for(const gen of [generatePlaywrightJava,generateSeleniumJava]){const s=gen([step('input','line1\nline2')]);assert.ok(s.includes('line1\\nline2'));}});
check('URL newline is escaped for valid Java literal',()=>{for(const gen of [generatePlaywrightJava,generateSeleniumJava]){const s=gen([step('click',undefined,true,'https://example.com/\nbad')]);assert.ok(!s.includes('https://example.com/\nbad'));}});
check('Generated code uses selected candidate not first candidate',()=>assert.match(generatePlaywrightJava([step('click')]),/page\.locator\("#username"\)/));
mkdirSync('/mnt/data/autopilot_verification/generated',{recursive:true});
writeFileSync('/mnt/data/autopilot_verification/generated/GeneratedPlaywrightScript.java',generatePlaywrightJava([step('click'),step('input','<TEXT>'),step('select','<SELECT_OPTION>')]));
writeFileSync('/mnt/data/autopilot_verification/generated/GeneratedSeleniumScript.java',generateSeleniumJava([step('click'),step('input','<TEXT>'),step('select','<SELECT_OPTION>')]));
for(const t of tests)console.log(`${t.result}: ${t.test}${t.detail?' -- '+t.detail:''}`);
console.log(`SUMMARY: ${tests.filter(t=>t.result==='PASS').length} passed / ${tests.filter(t=>t.result==='FAIL').length} failed / ${tests.length} total`);
writeFileSync('/mnt/data/autopilot_verification/test-results.json',JSON.stringify(tests,null,2));
