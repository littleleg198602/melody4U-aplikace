#include <jni.h>
#include <stdint.h>
#include "lame.h"
#define API(name) Java_com_melody4u_calendar_AudioEngine_##name
JNIEXPORT jlong JNICALL API(openEncoder)(JNIEnv *e,jclass c){
  lame_t l=lame_init();
  if(!l)return 0;
  lame_set_num_channels(l,2);
  lame_set_in_samplerate(l,44100);
  lame_set_out_samplerate(l,44100);
  lame_set_brate(l,160);
  lame_set_quality(l,5);
  lame_set_bWriteVbrTag(l,0);
  if(lame_init_params(l)<0){lame_close(l);return 0;}
  return (jlong)(intptr_t)l;
}
JNIEXPORT jint JNICALL API(encode)(JNIEnv *e,jclass c,jlong ptr,jshortArray input,jint frames,jbyteArray out){
  lame_t l=(lame_t)(intptr_t)ptr;
  if(!l||frames<0||frames>4096||(*e)->GetArrayLength(e,input)<frames*2||(*e)->GetArrayLength(e,out)<16384)return -1;
  jbyte *buf=(*e)->GetByteArrayElements(e,out,NULL);
  if(!buf)return -1;
  int n=-1;
  if(!frames)n=lame_encode_flush(l,(unsigned char*)buf,16384);
  else{
    jshort *samples=(*e)->GetShortArrayElements(e,input,NULL);
    if(samples){
      n=lame_encode_buffer_interleaved(l,samples,frames,(unsigned char*)buf,16384);
      (*e)->ReleaseShortArrayElements(e,input,samples,JNI_ABORT);
    }
  }
  (*e)->ReleaseByteArrayElements(e,out,buf,0);
  return n;
}
JNIEXPORT void JNICALL API(closeEncoder)(JNIEnv *e,jclass c,jlong ptr){
  if(ptr)lame_close((lame_t)(intptr_t)ptr);
}
