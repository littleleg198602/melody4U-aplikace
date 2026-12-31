package com.melody4u.calendar;

import android.media.*;
import java.io.*;
import java.nio.*;

// Pull-based decoder: only a single PCM block from each track is held in memory.
final class AudioEngine {
    static { System.loadLibrary("mp3lame"); System.loadLibrary("m4uaudio"); }
    private static native long openEncoder();
    private static native int encode(long handle,short[] pcm,int frames,byte[] output);
    private static native void closeEncoder(long handle);
    private static final int RATE=44100;
    private static final class Source implements Closeable {
        final MediaExtractor src = new MediaExtractor();
        final MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
        MediaCodec codec;
        int channels,rate;
        boolean inDone, outDone, have, last;
        ByteBuffer data=ByteBuffer.allocate(0);
        short a,b;
        double phase,l,r,prevL,prevR;
        Source(File f) throws IOException {
            try {
                src.setDataSource(f.getPath());
                for(int i=0;i<src.getTrackCount();i++){
                    MediaFormat fmt=src.getTrackFormat(i);
                    String type=fmt.getString(MediaFormat.KEY_MIME);
                    if(!type.startsWith("audio/")) continue;
                    src.selectTrack(i);
                    codec=MediaCodec.createDecoderByType(type);
                    codec.configure(fmt,null,null,0);
                    codec.start();
                    format(fmt);
                    return;
                }
                throw new IOException("no_audio");
            } catch(IOException | RuntimeException e){close();throw e;}
        }
        void format(MediaFormat f) throws IOException {
            rate=f.getInteger(MediaFormat.KEY_SAMPLE_RATE);
            channels=f.getInteger(MediaFormat.KEY_CHANNEL_COUNT);
            if(channels<1||channels>2||rate<8000||rate>192000||
                (f.containsKey("pcm-encoding")&&f.getInteger("pcm-encoding")!=AudioFormat.ENCODING_PCM_16BIT))
                throw new IOException("unsupported_format");
        }
        boolean more() throws IOException {
            long until=System.nanoTime()+15000000000L;
            while(!outDone){
                if(System.nanoTime()>until)throw new IOException("decoder_timeout");
                boolean fed=false;
                if(!inDone){
                    int q=codec.dequeueInputBuffer(0);
                    if(q>=0){
                        ByteBuffer input=codec.getInputBuffer(q);
                        input.clear();
                        int n=src.readSampleData(input,0);
                        inDone=n<0;
                        codec.queueInputBuffer(q,0,Math.max(0,n),inDone?0:src.getSampleTime(),
                            inDone?MediaCodec.BUFFER_FLAG_END_OF_STREAM:0);
                        if(!inDone) src.advance();
                        fed=true;
                    }
                }
                int j=codec.dequeueOutputBuffer(info,fed?0:5000);
                if(j==MediaCodec.INFO_OUTPUT_FORMAT_CHANGED)format(codec.getOutputFormat());
                if(j<0)continue;
                outDone=(info.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM)!=0;
                try{
                    if(info.size==0||(info.flags & MediaCodec.BUFFER_FLAG_CODEC_CONFIG)!=0)continue;
                    ByteBuffer buf=codec.getOutputBuffer(j);
                    buf.position(info.offset);buf.limit(info.offset+info.size);
                    if(data.capacity()<info.size)data=ByteBuffer.allocate(info.size).order(ByteOrder.nativeOrder());
                    data.clear();data.put(buf);data.flip();
                    return true;
                } finally {codec.releaseOutputBuffer(j,false);}
            }
            return false;
        }
        boolean read() throws IOException {
            if(data.remaining()<channels*2&&!more())return false;
            a=data.getShort();b=channels==1?a:data.getShort();
            return true;
        }
        boolean next() throws IOException {
            if(!have){
                if(!read())return false;
                have=true;phase=RATE;
            }
            while(phase>=RATE){
                if(last)return false;
                prevL=a;prevR=b;
                last=!read();
                phase-=RATE;
            }
            l=prevL+(a-prevL)*phase/RATE;
            r=prevR+(b-prevR)*phase/RATE;
            phase+=rate;
            return true;
        }
        public void close(){try{if(codec!=null)codec.release();}finally{src.release();}}
    }
    private static short limit(double x){
        double v=Math.abs(x);
        if(v<28000)return (short)x;
        return (short)Math.copySign(28000+4760*(v-28000)/(v-23240),x);
    }
    static void render(File voice,File music,File result,double gain,double delay) throws IOException {
        if(!(gain>=0&&gain<=1&&delay>=0&&delay<=10))throw new IOException("mix_params");
        try(Source v=new Source(voice);Source m=new Source(music);
            OutputStream out=new BufferedOutputStream(new FileOutputStream(result))){
            long enc=openEncoder();
            if(enc==0)throw new IOException("encoder_init");
            try{
                short[] pcm=new short[8192];
                byte[] compressed=new byte[16384];
                int start=(int)(delay*RATE),n=0,t=0;
                boolean ended=false,heard=false;
                double vol=start==0?gain:1.0;
                for(;;){
                    boolean playing=m.next();
                    if(playing){
                        if(t>RATE*1200)throw new IOException("music_too_long");
                        boolean talking=t>=start&&!ended;
                        if(talking&&!v.next()){ended=true;talking=false;}
                        heard|=talking;
                        double target=!ended&&t>=start-RATE/5?gain:1.0;
                        vol+=Math.max(-5.0/RATE,Math.min(1.0/RATE,target-vol));
                        pcm[n++]=limit(vol*m.l+(talking?v.l*1.12:0));
                        pcm[n++]=limit(vol*m.r+(talking?v.r*1.12:0));
                        t++;
                        if(n<pcm.length)continue;
                    }else{
                        if(!heard||(!ended&&v.next()))throw new IOException("music_too_short");
                    }
                    int len=encode(enc,pcm,n/2,compressed);
                    if(len<0)throw new IOException("encode_error");
                    out.write(compressed,0,len);
                    if(n==0)break;
                    n=0;
                }
            }finally{closeEncoder(enc);}
        }
    }
}
