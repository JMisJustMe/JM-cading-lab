package com.jmisjustme.ailatheocreation;
import android.app.Activity;
import android.os.Bundle;
import android.net.Uri;
import android.content.Intent;
import android.graphics.Color;
import android.view.View;
import android.widget.*;
import android.webkit.*;
import java.io.*;
import java.util.*;

// Existing Forge MainActivity + RouteOS asset interception organ. No privileged JS bridge.
public class MainActivity extends Activity {
 private static final String HOST="ailatheo.local";
 private static final String ROOT="https://"+HOST+"/unified-browser/";
 private static final String[] PAGES={"OPEN_FIRST_AILATHEO_CREATION_WORKBENCH_v3_0_ALPHA.html","OPEN_FIRST_AILATHEO_RECOVERED_TEACHING_ESTATE_v2_0.html","OPEN_FIRST_AILATHEO_LIVING_FEDERATION_v1_0.html"};
 private static final String LEGACY="file:///android_asset/index.html";
 private WebView web; private int current=0; private String pendingExport; private static final int EXPORT_REQUEST=303;
 private static boolean local(Uri u){return "https".equalsIgnoreCase(u.getScheme()) && HOST.equalsIgnoreCase(u.getHost()) && u.getUserInfo()==null && u.getPort()==-1;}
 private static String mime(String p){if(p.endsWith(".html"))return "text/html";if(p.endsWith(".js")||p.endsWith(".mjs"))return "application/javascript";if(p.endsWith(".json"))return "application/json";if(p.endsWith(".css"))return "text/css";return "application/octet-stream";}
 private WebResourceResponse held(int code,String reason){return new WebResourceResponse("text/plain","UTF-8",code,reason,Collections.singletonMap("Cache-Control","no-store"),new ByteArrayInputStream(("HOLD: "+reason).getBytes(java.nio.charset.StandardCharsets.UTF_8)));}
 private WebResourceResponse asset(Uri u){String p=u.getPath();if(p==null||p.length()<2)return held(404,"Missing asset");p=p.substring(1);if(p.contains("..")||!p.matches("[A-Za-z0-9._/-]+"))return held(403,"Invalid path");try{return new WebResourceResponse(mime(p),"UTF-8",getAssets().open(p));}catch(IOException e){return held(404,"Not bundled; use existing hosted entrance");}}
 private int dp(float value){return Math.round(value*getResources().getDisplayMetrics().density);}
 private Button door(String name){Button b=new Button(this);b.setAllCaps(false);b.setText(name);b.setTextSize(12);b.setTextColor(Color.rgb(225,239,249));b.setMinWidth(0);b.setMinimumWidth(0);b.setMinHeight(dp(48));b.setPadding(dp(3),0,dp(3),0);android.graphics.drawable.GradientDrawable bg=new android.graphics.drawable.GradientDrawable();bg.setColor(Color.rgb(18,35,51));bg.setCornerRadius(dp(9));bg.setStroke(dp(1),Color.rgb(50,76,97));b.setBackground(bg);return b;}
 private void open(int index){current=index;web.loadUrl(index==3?LEGACY:ROOT+PAGES[index]);}
 @Override public void onCreate(Bundle state){super.onCreate(state);getWindow().setStatusBarColor(Color.rgb(8,20,31));getWindow().setNavigationBarColor(Color.rgb(8,20,31));LinearLayout layout=new LinearLayout(this);layout.setOrientation(LinearLayout.VERTICAL);layout.setBackgroundColor(Color.rgb(8,20,31));layout.setOnApplyWindowInsetsListener((v,i)->{if(android.os.Build.VERSION.SDK_INT>=35){android.graphics.Insets b=i.getInsets(android.view.WindowInsets.Type.systemBars()|android.view.WindowInsets.Type.displayCutout());v.setPadding(b.left,b.top,b.right,b.bottom);}return i;});LinearLayout buttons=new LinearLayout(this);buttons.setOrientation(LinearLayout.HORIZONTAL);buttons.setPadding(dp(4),dp(4),dp(4),dp(4));String[] names={"Create","Teach","Assist","Touch Field","Online"};for(int i=0;i<names.length;i++){final int n=i;Button b=door(names[i]);b.setContentDescription(names[i]);if(i==4){b.setOnClickListener(v->{String page=current==3?PAGES[0]:PAGES[current];try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse("https://jmisjustme-estate.pages.dev/unified-browser/"+page)));}catch(Exception e){Toast.makeText(this,"Online entrance unavailable",Toast.LENGTH_LONG).show();}});}else b.setOnClickListener(v->open(n));LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(0,dp(48),1);lp.setMargins(dp(2),0,dp(2),0);buttons.addView(b,lp);}layout.addView(buttons,new LinearLayout.LayoutParams(-1,-2));web=new WebView(this);layout.addView(web,new LinearLayout.LayoutParams(-1,0,1));setContentView(layout);WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setAllowFileAccessFromFileURLs(false);s.setAllowUniversalAccessFromFileURLs(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);s.setSafeBrowsingEnabled(true);web.setWebChromeClient(new WebChromeClient(){
 @Override public boolean onJsPrompt(WebView view,String url,String message,String value,JsPromptResult result){
  if(!"JM_AILATHEO_EXPORT_HTML".equals(message))return super.onJsPrompt(view,url,message,value,result);
  if(!((ROOT+PAGES[0]).equals(url))||!((ROOT+PAGES[0]).equals(view.getUrl()))||pendingExport!=null||value==null||value.length()>2000000||!value.startsWith("<!doctype html>")){
   result.confirm("EXPORT_REQUEST_HELD");return true;
  }
  pendingExport=value;
  Intent request=new Intent(Intent.ACTION_CREATE_DOCUMENT);request.addCategory(Intent.CATEGORY_OPENABLE);request.setType("text/html");request.putExtra(Intent.EXTRA_TITLE,"AILatheo_Authored_Creation.html");
  try{startActivityForResult(request,EXPORT_REQUEST);result.confirm("CHOOSER_OPENED");}catch(Exception e){pendingExport=null;result.confirm("DOCUMENT_CHOOSER_UNAVAILABLE");}
  return true;
 }
 });web.setWebViewClient(new WebViewClient(){
 @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest q){Uri u=q.getUrl();if(local(u))return asset(u);if("file".equals(u.getScheme())&&LEGACY.equals(u.toString()))return null;if("http".equals(u.getScheme())||"https".equals(u.getScheme()))return held(403,"Online contact requires explicit Online entrance");return super.shouldInterceptRequest(v,q);}
 @Override public void onPageFinished(WebView v,String url){
 if((ROOT+PAGES[0]).equals(url))v.evaluateJavascript("window.JMNativeAuthoredExport=true",null);
 }
 @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest q){Uri u=q.getUrl();return !local(u)&&!LEGACY.equals(u.toString());}
 });if(state!=null){current=state.getInt("door",0);if(current<0||current>3)current=0;if(web.restoreState(state)==null)open(current);}else open(0);}
 @Override protected void onSaveInstanceState(Bundle out){out.putInt("door",current);web.saveState(out);super.onSaveInstanceState(out);}
 @Override public void onBackPressed(){if(web.canGoBack())web.goBack();else super.onBackPressed();}
 @Override protected void onActivityResult(int requestCode,int resultCode,Intent data){
 super.onActivityResult(requestCode,resultCode,data);
 if(requestCode!=EXPORT_REQUEST)return;
 String html=pendingExport;pendingExport=null;
 if(resultCode!=RESULT_OK||data==null||data.getData()==null||html==null){Toast.makeText(this,"Export cancelled; source preserved",Toast.LENGTH_LONG).show();return;}
 try(OutputStream stream=getContentResolver().openOutputStream(data.getData(),"w")){
  if(stream==null)throw new IOException("Destination unavailable");
  stream.write(html.getBytes(java.nio.charset.StandardCharsets.UTF_8));stream.flush();
  Toast.makeText(this,"Authored HTML saved",Toast.LENGTH_LONG).show();
 }catch(IOException|SecurityException e){Toast.makeText(this,"Export held: "+e.getMessage(),Toast.LENGTH_LONG).show();}
 }
 @Override protected void onDestroy(){if(web!=null){web.destroy();web=null;}super.onDestroy();}
}
