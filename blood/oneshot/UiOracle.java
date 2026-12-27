// Original: core/src/com/unciv/ui/images/ImageWithCustomSize.kt
// Original: core/src/com/unciv/ui/components/input/ClickableCircle.kt
// Original: core/src/com/unciv/ui/components/NonTransformGroup.kt
// Original: core/src/com/unciv/ui/images/ClippingImage.kt
import com.unciv.ui.images.*;
import com.unciv.ui.components.NonTransformGroup;
import com.unciv.ui.components.input.ClickableCircle;
import com.badlogic.gdx.scenes.scene2d.*;
import com.badlogic.gdx.scenes.scene2d.utils.BaseDrawable;
import com.badlogic.gdx.graphics.g2d.Batch;
import java.lang.reflect.Proxy;
import java.util.*;

class UiOracle {
 public static void main(String[] args) {
  Locale.setDefault(Locale.ROOT);
  BaseDrawable d=new BaseDrawable();
  d.setMinWidth(17.5f); d.setMinHeight(8.25f);
  ImageWithCustomSize img=new ImageWithCustomSize(d);
  for(boolean present:new boolean[]{true,false}){
   if(!present)img.setDrawable(null);
   for(float w:new float[]{-3,0,2.5f,53})for(float h:new float[]{0,4,-2}){
    img.setSize(w,h);
    System.out.println("image "+present+" "+w+" "+h+" "+img.getPrefWidth()+" "+img.getPrefHeight());
   }
  }
  ClickableCircle c=new ClickableCircle(10);
  for(float[] box:new float[][]{{10,10},{20,4},{0,0},{2,10}}){
   c.setSize(box[0],box[1]);
   for(float[] xy:new float[][]{{0,0},{5,5},{10,5},{9.99f,5},{1,2},{5,0},{5,10},{1,5}}){
    for(boolean t:new boolean[]{true,false})System.out.println("circle "+box[0]+" "+box[1]+" "+xy[0]+" "+xy[1]+" "+t+" "+(c.hit(xy[0],xy[1],t)==c));
   }
  }
  final List<String> events=new ArrayList<>();
  Batch batch=(Batch)Proxy.newProxyInstance(Batch.class.getClassLoader(),new Class[]{Batch.class},(p,m,a)->{
   if(m.getName().equals("flush"))events.add("flush");
   return null;
  });
  NonTransformGroup group=new NonTransformGroup(){
   protected void drawChildren(Batch b,float alpha){events.add("children "+(b==batch)+" "+alpha);}
  };
  for(float a:new float[]{0,0.25f,1})for(Batch b:new Batch[]{batch,null}){
   events.clear();group.draw(b,a);
   System.out.println("group "+group.isTransform()+" "+String.join(" ",events));
  }
  for(boolean enabled:new boolean[]{false}){
   events.clear();
   BaseDrawable drawable=new BaseDrawable(){
    public void draw(Batch b,float x,float y,float w,float h){events.add("draw");}
   };
   ClippingImage clip=new ClippingImage(drawable);
   Group parent=new Group();parent.setSize(40,30);parent.addActor(clip);
   clip.setSize(80,60);clip.draw(batch,0.25f);
   System.out.println("clip "+enabled+" "+String.join(" ",events));
  }
 }
}
